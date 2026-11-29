import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { color, maxFontScale, opacity, radius, space, stroke, tap, type } from '../theme';
import { Icon, type IconName } from './Icon';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityHint?: string;
  accessibilityLabel?: string;
  /** Icon before the label, tinted like it. */
  icon?: IconName;
  /** As wide as the label instead of the full width. */
  compact?: boolean;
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
  accessibilityLabel,
  icon,
  compact,
  variant,
}: Props & { variant: 'primary' | 'secondary' }) {
  const isPrimary = variant === 'primary';
  const tint = isPrimary ? color.field : color.text.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        isPrimary ? styles.primary : styles.secondary,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <View style={styles.content}>
        {icon ? <Icon name={icon} size={type.button.fontSize * 1.2} color={tint} /> : null}
        <Text
          maxFontSizeMultiplier={maxFontScale}
          style={[type.button, styles.label, { color: tint }]}
        >
          {label}
        </Text>
      </View>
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
  compact: { alignSelf: 'auto' },
  content: { flexDirection: 'row', alignItems: 'center', gap: space.s, flexShrink: 1 },
  label: { flexShrink: 1, textAlign: 'center' },
});
