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

type SecondaryProps = Props & {
  /** Deletes something: red label and outline (the one red in the app). */
  destructive?: boolean;
};

/** The main next step on a screen. Solid orange, black label. At most one per screen. */
export function PrimaryButton(props: Props) {
  return <BaseButton {...props} variant="primary" />;
}

/** Every other button: orange outline, orange label. */
export function SecondaryButton({ destructive, ...props }: SecondaryProps) {
  return <BaseButton {...props} variant={destructive ? 'danger' : 'secondary'} />;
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
}: Props & { variant: 'primary' | 'secondary' | 'danger' }) {
  const isPrimary = variant === 'primary';
  const tint = isPrimary ? color.field : variant === 'danger' ? color.danger : color.text.primary;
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
        variant === 'danger' && styles.danger,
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
  danger: { borderColor: color.danger },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  compact: { alignSelf: 'auto' },
  content: { flexDirection: 'row', alignItems: 'center', gap: space.s, flexShrink: 1 },
  label: { flexShrink: 1, textAlign: 'center' },
});
