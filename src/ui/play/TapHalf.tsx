/**
 * One half of a seat: tap for one step, hold for repeating steps.
 * Port of `LifeTapHalfView` in `SeatTapHalfViews.swift`.
 *
 * Tap and hold race each other: lifting the finger before 0.45 s is a tap, staying down
 * past it starts the repeat (and the tap is cancelled). Moving the finger more than a few
 * points cancels both, which leaves room for the seat swipes added in the next step.
 * Callbacks run on the JS thread because every step changes the game store.
 */
import { memo, useEffect, useLayoutEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  useLongPressGesture,
  useTapGesture,
} from 'react-native-gesture-handler';

import {
  amountPerTick,
  HOLD_REPEAT_DELAY,
  intervalAfterTick,
  type HoldRepeatMode,
} from '../../rules';

/** How far a finger may drift and still count as a tap or a hold. */
const TAP_SLOP = 12;

type Props = {
  /** -1 for the left half, +1 for the right. */
  direction: -1 | 1;
  holdMode: HoldRepeatMode;
  enabled: boolean;
  /** Called with the signed amount for each tap or repeat tick. */
  onStep: (delta: number) => void;
};

function TapHalfView({ direction, holdMode, enabled, onStep }: Props) {
  // Keep the latest values for the repeat timer without restarting it.
  const latest = useRef({ direction, holdMode, onStep });
  useLayoutEffect(() => {
    latest.current = { direction, holdMode, onStep };
  });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const stopRepeat = () => {
    if (timer.current !== undefined) clearTimeout(timer.current);
    timer.current = undefined;
  };

  const startRepeat = () => {
    stopRepeat();
    const { holdMode: mode } = latest.current;
    const amount = amountPerTick(mode);
    let tick = 0;
    const fire = () => latest.current.onStep(latest.current.direction * amount);
    const schedule = () => {
      timer.current = setTimeout(
        () => {
          tick += 1;
          fire();
          schedule();
        },
        intervalAfterTick(mode, tick) * 1000,
      );
    };
    fire();
    schedule();
  };

  useEffect(() => stopRepeat, []);
  useEffect(() => {
    if (!enabled) stopRepeat();
  }, [enabled]);

  const tap = useTapGesture({
    runOnJS: true,
    enabled,
    maxDistance: TAP_SLOP,
    onActivate: () => latest.current.onStep(latest.current.direction),
  });
  const hold = useLongPressGesture({
    runOnJS: true,
    enabled,
    minDuration: HOLD_REPEAT_DELAY * 1000,
    maxDistance: TAP_SLOP,
    onActivate: startRepeat,
    onFinalize: stopRepeat,
  });
  const gesture = useCompetingGestures(tap, hold);

  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.half} accessible={false} importantForAccessibility="no" />
    </GestureDetector>
  );
}

/**
 * Memoized: a life change redraws the seat but not its halves, so the native tap and hold
 * recognizers are not reconfigured on every tap.
 */
export const TapHalf = memo(TapHalfView);

const styles = StyleSheet.create({
  half: { flex: 1 },
});
