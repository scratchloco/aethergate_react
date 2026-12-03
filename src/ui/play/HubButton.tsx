/**
 * The round button in the middle of the table. Port of `hubCluster` in `PlayView.swift`.
 * During a commander damage or toxic edit it shows a return arrow, and a tap applies the edit.
 * Otherwise it is the menu button: tap opens the Menu, hold 0.55 s opens the shortcut wheel
 * (when the wheel is on). A hold never also counts as a tap.
 *
 * Gesture-handler gestures, so the ring dims on the UI thread the moment a finger lands and
 * the wheel opens the moment the hold is long enough, without waiting for the finger to lift.
 */
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  useLongPressGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import { useEffect } from 'react';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '../components';
import { color, motion, opacity, radius, stroke } from '../theme';

/** Swift: 68 pt, scaled with text size. */
export const HUB_SIZE = 68;
const BAR_WIDTH_RATIO = 0.34;
const BAR_HEIGHT = 2.5;
const BAR_GAP = 5;

/** Swift: LongPressGesture(minimumDuration: 0.55). */
export const HUB_HOLD_MS = 550;
/** A tap may last any time when there is no hold to wait for (Swift buttons fire on lift). */
const TAP_MAX_MS = 60_000;

export type HubMode = 'menu' | 'applyCommander' | 'applyToxic';

type Props = {
  size: number;
  mode: HubMode;
  onPress: () => void;
  /** Hold opens the shortcut wheel (menu mode, wheel on). */
  onHold?: () => void;
  /** Off while the first-time hint runs. */
  disabled?: boolean;
  /** First-time hint: grows to 1.1x and back, three times. */
  pulsing?: boolean;
};

/** Swift: scale 1.1, ease in and out 0.45 s, three times. */
const PULSE_SCALE = 1.1;
const PULSE_MS = 450;
const PULSES = 3;

export function HubButton({ size, mode, onPress, onHold, disabled, pulsing }: Props) {
  const barWidth = size * BAR_WIDTH_RATIO;
  const pressed = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({
    opacity: 1 - pressed.get() * (1 - opacity.pressed),
    transform: [{ scale: 1 - pressed.get() * 0.04 }],
  }));
  const holdEnabled = mode === 'menu' && onHold !== undefined && !disabled;
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.set(
      pulsing
        ? withRepeat(
            withSequence(
              withTiming(PULSE_SCALE, { duration: PULSE_MS, easing: Easing.inOut(Easing.ease) }),
              withTiming(1, { duration: PULSE_MS, easing: Easing.inOut(Easing.ease) }),
            ),
            PULSES,
            false,
            undefined,
            ReduceMotion.System,
          )
        : withTiming(1, { duration: motion.press.duration }),
    );
  }, [pulsing, pulse]);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));
  const hold = useLongPressGesture({
    enabled: holdEnabled,
    minDuration: HUB_HOLD_MS,
    maxDistance: 20,
    onActivate: () => {
      'worklet';
      pressed.set(withTiming(0, { duration: motion.press.duration }));
      if (onHold) scheduleOnRN(onHold);
    },
  });
  const tap = useTapGesture({
    enabled: !disabled,
    maxDistance: 20,
    maxDuration: TAP_MAX_MS,
    onBegin: () => {
      'worklet';
      pressed.set(1);
    },
    onActivate: () => {
      'worklet';
      scheduleOnRN(onPress);
    },
    onFinalize: () => {
      'worklet';
      pressed.set(withTiming(0, { duration: motion.press.duration }));
    },
  });

  const gesture = useExclusiveGestures(hold, tap);

  const a11y =
    mode === 'applyCommander'
      ? {
          label: 'Apply commander damage',
          hint: 'Applies all commander damage changes for this mode. You can also swipe left or right on the focus seat.',
        }
      : mode === 'applyToxic'
        ? {
            label: 'Apply toxic poison',
            hint: 'Applies toxic poison changes on every seat. To apply one seat, swipe left or right on it.',
          }
        : {
            label: 'Game menu',
            hint: holdEnabled
              ? 'Opens the game menu. Long-press for shortcuts.'
              : 'Opens the menu for game setup, new game, and settings.',
          };

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={pulseStyle}>
        <Animated.View
          accessible
          accessibilityRole="button"
          accessibilityLabel={a11y.label}
          accessibilityHint={a11y.hint}
          onAccessibilityTap={disabled ? undefined : onPress}
          accessibilityState={{ disabled: !!disabled }}
          accessibilityActions={
            holdEnabled ? [{ name: 'longpress', label: 'Shortcuts' }] : undefined
          }
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'longpress') onHold?.();
          }}
          style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }, pressStyle]}
        >
          {mode === 'menu' ? (
            <View style={[styles.bars, { gap: BAR_GAP }]}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={[styles.bar, { width: barWidth }]} />
              ))}
            </View>
          ) : (
            <Icon name="back" size={size * 0.4} color={color.accent} />
          )}
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  circle: {
    backgroundColor: color.field,
    borderWidth: stroke.standard,
    borderColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bars: { alignItems: 'center' },
  bar: { height: BAR_HEIGHT, borderRadius: radius.small, backgroundColor: color.accent },
});
