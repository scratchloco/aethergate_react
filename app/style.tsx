import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge, Card, SecondaryButton } from '../src/ui/components';
import { color, layout, maxFontScale, numbers, radius, space, stroke, type } from '../src/ui/theme';

const textLevels = [
  { label: 'Titles and values (100%)', color: color.text.primary },
  { label: 'Descriptions (75%)', color: color.text.secondary },
  { label: 'Hints and footnotes (55%)', color: color.text.tertiary },
  { label: 'Disabled (40%)', color: color.text.disabled },
];

const lineLevels = [
  { label: 'Strong line', color: color.line.strong },
  { label: 'Standard line', color: color.line.standard },
  { label: 'Subtle line', color: color.line.subtle },
];

/** A quick visual check of the design tokens on a real phone. */
export default function StyleGuideScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page}>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.screenTitle, styles.primary]}>
          Style guide
        </Text>

        <Card filled title="Text strengths">
          {textLevels.map((level) => (
            <Text
              key={level.label}
              maxFontSizeMultiplier={maxFontScale}
              style={[type.body, { color: level.color }]}
            >
              {level.label}
            </Text>
          ))}
        </Card>

        <Card filled title="Lines">
          {lineLevels.map((level) => (
            <View key={level.label} style={[styles.lineSample, { borderColor: level.color }]}>
              <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
                {level.label}
              </Text>
            </View>
          ))}
        </Card>

        <Card title="Rounded numbers" subtitle="Life totals on the play table use this font.">
          <Text
            maxFontSizeMultiplier={maxFontScale}
            style={[type.display, numbers, styles.primary]}
          >
            40
          </Text>
        </Card>

        <Card title="Badge">
          <Badge label="Beta" />
        </Card>

        <SecondaryButton label="Back" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.field },
  page: {
    gap: space.l,
    padding: space.page,
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
  },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  lineSample: {
    marginTop: space.s,
    padding: space.m,
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.standard,
  },
});
