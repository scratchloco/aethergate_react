/** Help building blocks. Port of `HelpComponents.swift`. */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SubsectionTitle } from '../components';
import { color, maxFontScale, space, type } from '../theme';

/** "• Tap a seat's left or right half to change life by 1." with the first words in bold. */
export function HelpBullet({ emphasis, text }: { emphasis?: string; text: string }) {
  return (
    <View style={styles.bullet}>
      <Text
        maxFontSizeMultiplier={maxFontScale}
        style={[type.caption, styles.dot]}
        accessible={false}
        importantForAccessibility="no"
      >
        •
      </Text>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.text]}>
        {emphasis ? <Text style={styles.strong}>{emphasis} </Text> : null}
        {text}
      </Text>
    </View>
  );
}

export function HelpTopic({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.topic}>
      <SubsectionTitle text={title} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bullet: { flexDirection: 'row', gap: space.s },
  dot: { color: color.text.secondary, fontWeight: '700' },
  text: { flex: 1, color: color.text.secondary },
  strong: { fontWeight: '600' },
  topic: { gap: space.s },
});
