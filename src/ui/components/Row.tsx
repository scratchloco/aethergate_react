import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tapFeedback } from '../feedback';
import { color, maxFontScale, opacity, radius, space, stroke, tap, type } from '../theme';
import { Icon } from './Icon';

const CHEVRON = 14;

type Props = {
  title: string;
  subtitle?: string;
  onPress: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Shown before the chevron, e.g. a "Me" badge or a check. */
  trailing?: ReactNode;
  /** Hide the chevron (rows that pick rather than open). */
  chevron?: boolean;
  selected?: boolean;
  /** Dimmed and not tappable. */
  disabled?: boolean;
};

/** Outlined row: title, optional caption at 75%, chevron at 55%. Min height 52. */
export function Row({
  title,
  subtitle,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  trailing,
  chevron = true,
  selected,
  disabled,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      accessibilityHint={accessibilityHint}
      accessibilityState={selected === undefined && !disabled ? undefined : { selected, disabled }}
      disabled={disabled}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        selected && styles.selected,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <View style={styles.text}>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.rowTitle, styles.title]}>
          {title}
        </Text>
        {subtitle ? (
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.subtitle]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {chevron ? <Icon name="chevron" size={CHEVRON} color={color.text.tertiary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: tap.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    padding: space.m,
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
  },
  selected: { borderWidth: stroke.selected, borderColor: color.line.strong },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  text: { flex: 1, gap: space.xs },
  title: { color: color.text.primary },
  subtitle: { color: color.text.secondary },
});
