/**
 * A button inside a seat (Did you Die?, Revive, seat options cells).
 *
 * Uses a gesture-handler tap instead of Pressable so it lights up on the UI thread the moment a
 * finger lands, and so the seat swipe can take over cleanly if the finger moves.
 */
import { memo, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { motion, opacity } from '../theme';

/** Movement allowed before the tap gives way to a swipe. */
const TAP_SLOP = 12;

type Props = {
  onPress: () => void;
  enabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel: string;
  accessibilityHint?: string;
  children: ReactNode;
};

function SeatButtonView({
  onPress,
  enabled = true,
  style,
  accessibilityLabel,
  accessibilityHint,
  children,
}: Props) {
  const latest = useRef(onPress);
  useLayoutEffect(() => {
    latest.current = onPress;
  });
  const press = () => latest.current();

  const pressed = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({
    opacity: 1 - pressed.get() * (1 - opacity.pressed),
    transform: [{ scale: 1 - pressed.get() * 0.03 }],
  }));

  const tap = useTapGesture({
    enabled,
    maxDistance: TAP_SLOP,
    onBegin: () => {
      'worklet';
      pressed.set(1);
    },
    onActivate: () => {
      'worklet';
      scheduleOnRN(press);
    },
    onFinalize: () => {
      'worklet';
      pressed.set(withTiming(0, { duration: motion.press.duration }));
    },
  });

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        style={[style, pressStyle]}
        accessible
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: !enabled }}
        onAccessibilityTap={enabled ? press : undefined}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

export const SeatButton = memo(SeatButtonView);
