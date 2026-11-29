import { Pressable, StyleSheet, Text } from 'react-native';

import { tapFeedback } from '../feedback';
import { color, maxFontScale, opacity, radius, space, stroke, tap, type } from '../theme';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Share a row's width equally (segmented buttons). */
  fill?: boolean;
};

/** A choice in a row of options. Selected: full-strength outline at 2 pt. */
export function Chip({ label, selected, onPress, accessibilityLabel, disabled, fill }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.chip,
        fill && styles.fill,
        selected && styles.selected,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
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
  fill: { flex: 1, minHeight: tap.iconButton },
  disabled: { opacity: opacity.disabled },
  selected: { borderWidth: stroke.selected, borderColor: color.line.strong },
  pressed: { opacity: opacity.pressed },
  label: { color: color.text.secondary },
  labelSelected: { color: color.text.primary },
});
