import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tapFeedback } from '../feedback';
import { color, maxFontScale, numbers, opacity, radius, space, stroke, tap, type } from '../theme';
import { Icon } from './Icon';

const ICON = 18;

type Props = {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  /** Screen-reader name, e.g. "Starting life". */
  label: string;
  /** How the value reads, e.g. "40" or "4 players". */
  format?: (n: number) => string;
  /** Dimmed and not changeable. */
  disabled?: boolean;
};

/**
 * Minus, value, plus (RN has no stepper). Buttons are outlined chips; the value uses tabular
 * digits. Screen readers get one adjustable element: swipe up or down to change it.
 */
export function Stepper({ value, min, max, onChange, label, format = String, disabled }: Props) {
  const set = (n: number) => {
    if (disabled) return;
    const next = Math.min(max, Math.max(min, n));
    if (next === value) return;
    tapFeedback();
    onChange(next);
  };
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: format(value) }}
      accessibilityState={{ disabled }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        set(e.nativeEvent.actionName === 'increment' ? value + 1 : value - 1)
      }
    >
      <StepButton icon="minus" disabled={disabled || value <= min} onPress={() => set(value - 1)} />
      <Text
        maxFontSizeMultiplier={maxFontScale}
        style={[type.screenTitle, numbers, styles.value, disabled && styles.disabled]}
        numberOfLines={1}
      >
        {format(value)}
      </Text>
      <StepButton icon="plus" disabled={disabled || value >= max} onPress={() => set(value + 1)} />
    </View>
  );
}

function StepButton({
  icon,
  disabled,
  onPress,
}: {
  icon: 'minus' | 'plus';
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      importantForAccessibility="no"
      accessibilityElementsHidden
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={ICON} color={color.text.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  value: { flex: 1, color: color.text.primary, textAlign: 'center' },
  button: {
    minWidth: tap.iconButton,
    minHeight: tap.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
  },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
});
