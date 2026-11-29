/**
 * The round button in the middle of the table. Port of `hubCluster` in `PlayView.swift`.
 * During a commander damage or toxic edit it shows a return arrow, and a tap applies the edit.
 * Otherwise it is the menu button. The hold for the shortcut wheel comes with the hub step.
 *
 * A gesture-handler tap, so the ring dims on the UI thread the moment a finger lands.
 */
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '../components';
import { color, motion, opacity, radius, stroke } from '../theme';

/** Swift: 68 pt, scaled with text size. */
export const HUB_SIZE = 68;
const BAR_WIDTH_RATIO = 0.34;
const BAR_HEIGHT = 2.5;
const BAR_GAP = 5;

export type HubMode = 'menu' | 'applyCommander' | 'applyToxic';

type Props = { size: number; mode: HubMode; onPress: () => void };

export function HubButton({ size, mode, onPress }: Props) {
  const barWidth = size * BAR_WIDTH_RATIO;
  const pressed = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({
    opacity: 1 - pressed.get() * (1 - opacity.pressed),
    transform: [{ scale: 1 - pressed.get() * 0.04 }],
  }));
  const tap = useTapGesture({
    maxDistance: 20,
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

  const a11y =
    mode === 'applyCommander'
      ? {
          label: 'Apply commander damage',
          hint: 'Applies all commander damage changes for this mode. You can also swipe left or right on the focus seat.',
        }
      : mode === 'applyToxic'
        ? {
            label: 'Apply toxic poison',
            hint: 'Applies toxic poison changes. You can also swipe left or right on that seat.',
          }
        : { label: 'Game menu', hint: 'Opens the game menu.' };

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={a11y.label}
        accessibilityHint={a11y.hint}
        onAccessibilityTap={onPress}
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
