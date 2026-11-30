import type { ComponentProps } from 'react';
import { Platform, StyleSheet, Switch, Text, View } from 'react-native';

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
 * iOS 26 draws its switch 28 points tall at the top of a box React Native sizes taller,
 * so the switch sat above the row's center and left empty space below it. Pinning the
 * box to the drawn height keeps the switch centered with its label.
 */
const IOS_26_SWITCH_HEIGHT = 28;
const isIOS26OrLater = Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 26;

type AppSwitchProps = Omit<
  ComponentProps<typeof Switch>,
  'trackColor' | 'thumbColor' | 'ios_backgroundColor' | 'style'
> & {
  /** Track color when on. Defaults to the accent. */
  tint?: string;
};

/** The app's on/off switch: accent track, and centered correctly on iOS 26. */
export function AppSwitch({ tint = color.accent, ...props }: AppSwitchProps) {
  return (
    <Switch
      {...props}
      style={isIOS26OrLater ? styles.ios26Switch : undefined}
      trackColor={{ true: tint, false: color.line.subtle }}
      thumbColor={color.overlayText}
      ios_backgroundColor={color.line.subtle}
    />
  );
}

const styles = StyleSheet.create({
  ios26Switch: { height: IOS_26_SWITCH_HEIGHT },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: tap.minimum },
  label: { flex: 1, color: color.text.primary },
  disabled: { opacity: opacity.disabled },
});
