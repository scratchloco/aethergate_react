/**
 * One half of a seat: tap for one step, hold for repeating steps.
 * Port of `LifeTapHalfView` in `SeatTapHalfViews.swift`.
 *
 * Tap and hold race each other: lifting the finger before 0.45 s is a tap, staying down
 * past it starts the repeat (and the tap is cancelled). Moving the finger more than a few
 * points cancels both, which leaves room for the seat swipes added in the next step.
 * The gesture callbacks run on the UI thread: the half lights up the moment a finger touches
 * it, without waiting for JavaScript. Only the step itself hops to JavaScript, because it
 * changes the game store.
 */
import { memo, useEffect, useLayoutEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  useLongPressGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import {
  amountPerTick,
  HOLD_REPEAT_DELAY,
  intervalAfterTick,
  type HoldRepeatMode,
} from '../../rules';

/** How far a finger may drift and still count as a tap or a hold. */
const TAP_SLOP = 12;
/** The touch highlight fades out this fast after the finger lifts. */
const PRESS_FADE_MS = 160;

type Props = {
  /** -1 for the left half, +1 for the right. */
  direction: -1 | 1;
  holdMode: HoldRepeatMode;
  enabled: boolean;
  /** Called with the signed amount for each tap or repeat tick. */
  onStep: (delta: number) => void;
  /** Faint wash shown under the finger (the seat's own color at fill strength). */
  pressColor: string;
};

function TapHalfView({ direction, holdMode, enabled, onStep, pressColor }: Props) {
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

  const tapStep = () => latest.current.onStep(latest.current.direction);

  // 1 while a finger is down on this half.
  const pressed = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({ opacity: pressed.get() }));

  const tap = useTapGesture({
    enabled,
    maxDistance: TAP_SLOP,
    onBegin: () => {
      'worklet';
      pressed.set(1);
    },
    onActivate: () => {
      'worklet';
      scheduleOnRN(tapStep);
    },
    onFinalize: () => {
      'worklet';
      pressed.set(withTiming(0, { duration: PRESS_FADE_MS }));
    },
  });
  const hold = useLongPressGesture({
    enabled,
    minDuration: HOLD_REPEAT_DELAY * 1000,
    maxDistance: TAP_SLOP,
    onBegin: () => {
      'worklet';
      pressed.set(1);
    },
    onActivate: () => {
      'worklet';
      scheduleOnRN(startRepeat);
    },
    onFinalize: () => {
      'worklet';
      pressed.set(withTiming(0, { duration: PRESS_FADE_MS }));
      scheduleOnRN(stopRepeat);
    },
  });
  const gesture = useCompetingGestures(tap, hold);

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={styles.half} accessible={false} importantForAccessibility="no">
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: pressColor }, pressStyle]}
        />
      </Animated.View>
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
