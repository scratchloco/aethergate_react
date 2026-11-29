import { Pressable, StyleSheet, Text } from 'react-native';

import { tapFeedback } from '../feedback';
import { color, maxFontScale, opacity, radius, space, stroke, tap, type } from '../theme';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
};

/** A choice in a row of options. Selected: full-strength outline at 2 pt. */
export function Chip({ label, selected, onPress, accessibilityLabel }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed]}
    >
      <Text
        maxFontSizeMultiplier={maxFontScale}
        style={[type.button, selected ? styles.labelSelected : styles.label]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: tap.minimum,
    minWidth: tap.minimum,
    paddingHorizontal: space.m,
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { borderWidth: stroke.selected, borderColor: color.line.strong },
  pressed: { opacity: opacity.pressed },
  label: { color: color.text.secondary },
  labelSelected: { color: color.text.primary },
});
