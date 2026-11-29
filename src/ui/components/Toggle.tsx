import { StyleSheet, Switch, Text, View } from 'react-native';

import { color, maxFontScale, opacity, space, tap, type } from '../theme';

type Props = {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  /** Track color when on. Defaults to the accent; the seat color sheet uses the seat color. */
  tint?: string;
  /** Screen-reader hint, e.g. what the setting changes at the table. */
  hint?: string;
  /** Dimmed and not changeable (a setting that depends on another one being on). */
  disabled?: boolean;
};

/** A labeled on/off switch tinted with the accent. The whole row is one switch for screen readers. */
export function Toggle({ label, value, onChange, tint = color.accent, hint, disabled }: Props) {
  return (
    <View style={[styles.row, disabled && styles.disabled]}>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.label]}>
        {label}
      </Text>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={hint}
        disabled={disabled}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: tint, false: color.line.subtle }}
        thumbColor={color.overlayText}
        ios_backgroundColor={color.line.subtle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: tap.minimum },
  label: { flex: 1, color: color.text.primary },
  disabled: { opacity: opacity.disabled },
});
