import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text } from 'react-native';

import { color, maxFontScale, opacity, radius, space, stroke, tap, type } from '../theme';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityHint?: string;
};

/** The main next step on a screen. Solid orange, black label. At most one per screen. */
export function PrimaryButton(props: Props) {
  return <BaseButton {...props} variant="primary" />;
}

/** Every other button: orange outline, orange label. */
export function SecondaryButton(props: Props) {
  return <BaseButton {...props} variant="secondary" />;
}

function BaseButton({
  label,
  onPress,
  disabled,
  accessibilityHint,
  variant,
}: Props & { variant: 'primary' | 'secondary' }) {
  const isPrimary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        isPrimary ? styles.primary : styles.secondary,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text
        maxFontSizeMultiplier={maxFontScale}
        style={[type.button, isPrimary ? styles.primaryLabel : styles.secondaryLabel]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: tap.minimum,
    paddingVertical: space.l,
    paddingHorizontal: space.xl,
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  primary: { backgroundColor: color.accent },
  secondary: { borderWidth: stroke.hairline, borderColor: color.line.standard },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  primaryLabel: { color: color.field },
  secondaryLabel: { color: color.text.primary },
});
