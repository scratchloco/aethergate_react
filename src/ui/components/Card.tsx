import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { color, maxFontScale, radius, space, stroke, type } from '../theme';

type Props = {
  title: string;
  subtitle?: string;
  /** Section cards get the faint orange fill; action cards stay clear. */
  filled?: boolean;
  /** Hero card: full-strength outline and bold title. */
  hero?: boolean;
  children?: ReactNode;
};

export function Card({ title, subtitle, filled, hero, children }: Props) {
  return (
    <View style={[styles.card, filled && styles.filled, hero && styles.hero]}>
      <Text
        maxFontSizeMultiplier={maxFontScale}
        style={[hero ? type.heroTitle : type.cardTitle, styles.title]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.subtitle]}>
          {subtitle}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.l,
    gap: space.xs,
    borderRadius: radius.large,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
  },
  filled: { backgroundColor: color.fillFaint },
  hero: { borderColor: color.line.strong },
  title: { color: color.text.primary },
  subtitle: { color: color.text.secondary },
});
