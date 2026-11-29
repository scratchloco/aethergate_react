/**
 * The round button in the middle of the table. In this step a tap opens a small menu;
 * the hold for the shortcut wheel and the return arrow for modes come in later steps.
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { tapFeedback } from '../feedback';
import { color, opacity, radius, stroke } from '../theme';

/** Swift: 68 pt, scaled with text size. */
export const HUB_SIZE = 68;
const BAR_WIDTH_RATIO = 0.34;
const BAR_HEIGHT = 2.5;
const BAR_GAP = 5;

type Props = { size: number; onPress: () => void };

export function HubButton({ size, onPress }: Props) {
  const barWidth = size * BAR_WIDTH_RATIO;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Game menu"
      accessibilityHint="Opens the game menu."
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.circle,
        { width: size, height: size, borderRadius: size / 2 },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.bars, { gap: BAR_GAP }]}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.bar, { width: barWidth }]} />
        ))}
      </View>
    </Pressable>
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
  pressed: { opacity: opacity.pressed },
  bars: { alignItems: 'center' },
  bar: { height: BAR_HEIGHT, borderRadius: radius.small, backgroundColor: color.accent },
});
