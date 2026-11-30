import type { ComponentProps } from 'react';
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
      <AppSwitch
        accessibilityLabel={label}
        accessibilityHint={hint}
        disabled={disabled}
        value={value}
        onValueChange={onChange}
        tint={tint}
      />
    </View>
  );
}

/**
 * React Native's iOS Switch sets `alignSelf: 'flex-start'`, which overrides a row's
 * `alignItems: 'center'` and pins the switch to the top of the row, above its label.
 * Centering it here keeps every switch on the same line as its text.
 */
type AppSwitchProps = Omit<
  ComponentProps<typeof Switch>,
  'trackColor' | 'thumbColor' | 'ios_backgroundColor' | 'style'
> & {
  /** Track color when on. Defaults to the accent. */
  tint?: string;
};

/** The app's on/off switch: accent track, vertically centered in its row. */
export function AppSwitch({ tint = color.accent, ...props }: AppSwitchProps) {
  return (
    <Switch
      {...props}
      style={styles.switch}
      trackColor={{ true: tint, false: color.line.subtle }}
      thumbColor={color.overlayText}
      ios_backgroundColor={color.line.subtle}
    />
  );
}

const styles = StyleSheet.create({
  switch: { alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: tap.minimum },
  label: { flex: 1, color: color.text.primary },
  disabled: { opacity: opacity.disabled },
});
