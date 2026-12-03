/**
 * The round up/down handle at the top of a seat. Hold it 0.45 s (medium buzz), then drag
 * (two heavy buzzes) onto another seat and let go to swap. Double-tap hides every handle until
 * the next reset. Port of `seatReorderHandle` and `seatReorderGesture` in `PlayerSeat.swift`.
 *
 * The handle's gesture sits inside the seat's swipe gesture. Before the hold is long enough a
 * drag is a normal seat swipe; once it is, the handle owns the finger and every seat's swipes
 * stay off until it lifts.
 */
import { memo, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  type PanGesture,
  usePanGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { closeSeatOptions, hideSeatReorderHandles, swapPlayers } from '../../rules';
import * as Telemetry from '../../services/telemetry';
import { applyGame, setTableUi } from '../../state';
import { Icon } from '../components';
import { seatReorderArmed, seatReorderPickUp, successFeedback, tapFeedback } from '../feedback';
import { alpha, color, opacity, space, springs, stroke } from '../theme';
import {
  dropTarget,
  REORDER_HOLD_MS,
  reorderDragging,
  reorderHover,
  reorderLifted,
  reorderOffsetX,
  reorderOffsetY,
  reorderSource,
  screenMoveToTable,
  tableGeometry,
} from './reorder';

/** Swift: SF Symbol at .title3 (20 pt) with Space.s around it. */
const ICON_SIZE = 20;
/** Swift: the touch area is at least 96 x 48. */
const HIT_WIDTH = 96;
const HIT_HEIGHT = 48;
/** Swift: Theme.field at 92% behind the arrows. */
const BACKDROP = alpha(color.field, 0.92);

/** Gap between the seat's top edge and the handle (Swift: Space.s). */
export const REORDER_HANDLE_TOP = space.s;

/** How far down from the seat's top edge the handle's circle reaches. */
export function reorderHandleBottom(fontScale: number, top: number = REORDER_HANDLE_TOP): number {
  const circle = ICON_SIZE * fontScale + space.s * 2;
  const hit = Math.max(HIT_HEIGHT, circle);
  return top + (hit + circle) / 2;
}

type Props = {
  index: number;
  textColor: string;
  /** Off while the first-time hint runs. */
  enabled: boolean;
  /** Text size multiplier (already capped). */
  fontScale: number;
  /**
   * The seat's swipe. It waits while the handle is held, so once the hold is long enough the
   * drag stays with the handle (Swift: highPriorityGesture on the handle).
   */
  seatSwipe: PanGesture;
};

function onArmed() {
  seatReorderArmed();
}

function onPickUp(index: number) {
  seatReorderPickUp();
  applyGame((g) => closeSeatOptions(g));
  setTableUi({ reorderLiftSeat: index });
}

function onSwap(a: number, b: number) {
  successFeedback();
  applyGame((g) => swapPlayers(g, a, b), {
    after: (_, next) => Telemetry.seatSwapCompleted(a, b, next),
  });
  setTableUi({ reorderLiftSeat: undefined });
}

function onDropped() {
  setTableUi({ reorderLiftSeat: undefined });
}

function ReorderHandleView({ index, textColor, enabled, fontScale, seatSwipe }: Props) {
  const pan = usePanGesture({
    enabled,
    block: seatSwipe,
    activateAfterLongPress: REORDER_HOLD_MS,
    onActivate: () => {
      'worklet';
      reorderSource.set(index);
      scheduleOnRN(onArmed);
    },
    onUpdate: (e) => {
      'worklet';
      if (reorderSource.get() !== index) return;
      const geometry = tableGeometry.get();
      if (!reorderDragging.get()) {
        if (Math.abs(e.translationX) < 1 && Math.abs(e.translationY) < 1) return;
        reorderDragging.set(true);
        reorderLifted.set(index);
        scheduleOnRN(onPickUp, index);
      }
      const move = screenMoveToTable(
        e.translationX,
        e.translationY,
        geometry.rotated,
        geometry.flipped,
      );
      reorderOffsetX.set(move.x);
      reorderOffsetY.set(move.y);
      reorderHover.set(dropTarget(geometry, e.absoluteX, e.absoluteY, index));
    },
    onDeactivate: (e) => {
      'worklet';
      if (reorderSource.get() !== index || !reorderDragging.get()) return;
      const target = dropTarget(tableGeometry.get(), e.absoluteX, e.absoluteY, index);
      if (target >= 0) {
        // The two players trade places in the data, so both seats snap into their new spots.
        reorderOffsetX.set(0);
        reorderOffsetY.set(0);
        reorderLifted.set(-1);
        scheduleOnRN(onSwap, index, target);
      } else {
        reorderOffsetX.set(withSpring(0, springs.standard));
        reorderOffsetY.set(
          withSpring(0, springs.standard, () => {
            reorderLifted.set(-1);
            scheduleOnRN(onDropped);
          }),
        );
      }
    },
    onFinalize: () => {
      'worklet';
      if (reorderSource.get() !== index) return;
      reorderSource.set(-1);
      reorderDragging.set(false);
      reorderHover.set(-1);
    },
  });

  const hide = useCallback(() => {
    tapFeedback();
    applyGame((g) => hideSeatReorderHandles(g));
  }, []);
  const doubleTap = useTapGesture({
    enabled,
    numberOfTaps: 2,
    onActivate: () => {
      'worklet';
      scheduleOnRN(hide);
    },
  });

  const gesture = useSimultaneousGestures(pan, doubleTap);
  const icon = ICON_SIZE * fontScale;

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[styles.hit, { minWidth: HIT_WIDTH, minHeight: HIT_HEIGHT }]}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Reorder seat"
        accessibilityHint="Long press, then drag onto another seat to swap places. Double tap to hide reorder controls until the next reset or player count change."
        accessibilityActions={[{ name: 'activate', label: 'Hide reorder controls' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'activate') hide();
        }}
      >
        <View
          style={[
            styles.circle,
            {
              padding: space.s,
              borderRadius: (icon + space.s * 2) / 2,
              borderColor: alpha(textColor, opacity.lineStandard),
            },
          ]}
        >
          <Icon name="reorder" size={icon} color={textColor} />
        </View>
      </View>
    </GestureDetector>
  );
}

export const ReorderHandle = memo(ReorderHandleView);

const styles = StyleSheet.create({
  hit: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.l },
  circle: { backgroundColor: BACKDROP, borderWidth: stroke.hairline },
});
