/**
 * Settings building blocks. Port of `SettingsSection`, `SettingsSectionFooter`,
 * `SettingsSubsectionTitle` and `SettingsSubsectionDivider` in `SettingsComponents.swift`.
 */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { color, maxFontScale, radius, space, stroke, type } from '../theme';

type Props = {
  title: string;
  footer?: string;
  /** Settings pages: faint fill and subtle outline. Editors: clear with a standard hairline. */
  variant?: 'filled' | 'outlined';
  children: ReactNode;
};

/** A titled card that groups settings. */
export function SettingsSection({ title, footer, variant = 'filled', children }: Props) {
  return (
    <View style={styles.section}>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={maxFontScale}
        style={[type.rowTitle, styles.title]}
      >
        {title}
      </Text>
      <View style={[styles.card, variant === 'filled' ? styles.filled : styles.outlined]}>
        {children}
      </View>
      {footer ? <SectionFooter text={footer} /> : null}
    </View>
  );
}

/** Small explaining line under a section, at 55%. */
export function SectionFooter({ text }: { text: string }) {
  return (
    <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.footer]}>
      {text}
    </Text>
  );
}

/** Small caps label inside a section ("PACE", "ELIMINATION"). */
export function SubsectionTitle({ text }: { text: string }) {
  return (
    <Text
      accessibilityRole="header"
      maxFontSizeMultiplier={maxFontScale}
      style={[type.badge, styles.subTitle]}
    >
      {text}
    </Text>
  );
}

/** Thin line between subsections. */
export function SubsectionDivider() {
  return <View style={styles.divider} accessible={false} importantForAccessibility="no" />;
}

const styles = StyleSheet.create({
  section: { gap: space.m },
  title: { color: color.text.primary },
  card: {
    padding: space.l,
    gap: space.l,
    borderRadius: radius.large,
    borderCurve: 'continuous',
  },
  filled: {
    backgroundColor: color.fillFaint,
    borderWidth: stroke.standard,
    borderColor: color.line.subtle,
  },
  outlined: { borderWidth: stroke.hairline, borderColor: color.line.standard },
  footer: { color: color.text.tertiary },
  subTitle: { color: color.text.secondary },
  divider: {
    height: stroke.hairline,
    backgroundColor: color.line.subtle,
    marginVertical: space.xs,
  },
});
