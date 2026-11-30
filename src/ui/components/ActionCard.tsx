import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tapFeedback } from '../feedback';
import { color, maxFontScale, opacity, radius, space, stroke, type } from '../theme';
import { Icon, type IconName } from './Icon';

/** Swift: title2 icon in a 36 wide column. */
const ICON_SIZE = 26;
const ICON_COLUMN = 36;
const CHEVRON = 15;

type Props = {
  icon: IconName;
  title: string;
  /** Optional line under the title (the launch screen shows titles only). */
  subtitle?: string;
  onPress: () => void;
  /** Spoken instead of title + subtitle. */
  accessibilityLabel?: string;
  /** What the card does, for screen readers. */
  accessibilityHint?: string;
  disabled?: boolean;
};

/**
 * Launch screen choice: icon column, title, a line under it, chevron. Full orange hairline
 * outline, clear fill. Pressed 78%, disabled 40% with no chevron. Port of `ActionCard` in
 * `SessionLaunchView.swift`.
 */
export function ActionCard({
  icon,
  title,
  subtitle,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  disabled,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}. ${subtitle}` : title)}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.card,
        !subtitle && styles.titleOnly,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <View style={styles.iconColumn}>
        <Icon name={icon} size={ICON_SIZE} color={color.accent} />
      </View>
      <View style={styles.text}>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.cardTitle, styles.title]}>
          {title}
        </Text>
        {subtitle ? (
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.subtitle]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {disabled ? null : (
        <View style={styles.chevron}>
          <Icon name="chevron" size={CHEVRON} color={color.text.tertiary} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.l,
    padding: space.l,
    borderRadius: radius.large,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.strong,
  },
  titleOnly: { alignItems: 'center' },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  iconColumn: { width: ICON_COLUMN, alignItems: 'center', paddingTop: space.xxs },
  text: { flex: 1, gap: space.s },
  title: { color: color.text.primary },
  subtitle: { color: color.text.primary },
  chevron: { paddingTop: space.xs },
});
