import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LONG_PRESS_STEPS, updateSettingsNow, useSettings } from '../src/state';
import { Badge, Card, Chip, Row, SheetPage, Toggle } from '../src/ui/components';
import { PodEditorSheet } from '../src/ui/setup/SelectPodSheet';
import { color, maxFontScale, space, type } from '../src/ui/theme';

const version = Constants.expoConfig?.version ?? '0.1.0';
const build = Constants.expoConfig?.ios?.buildNumber ?? '1';
const isBeta = version.startsWith('0.');

/**
 * Stand-in Settings until the real Settings hub arrives (blueprint step 9). Keeps the two
 * table options the old "try the table" popup had, a way to create a pod (Pod Manager comes
 * with step 9), and the style guide.
 */
export default function SettingsScreen() {
  const distractionFree = useSettings((s) => s.distractionFree);
  const speedCount = useSettings((s) => s.longPressSpeedCount);
  const step = useSettings((s) => s.longPressStep);
  const [podOpen, setPodOpen] = useState(false);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <SheetPage
        title="Settings"
        back={{ label: 'Back', onPress: () => router.back() }}
        action={{ label: 'Done', onPress: () => router.back() }}
      >
        <Card
          filled
          title="More settings soon"
          subtitle="Players, pods, quips, play shortcuts, history and help arrive in the next step."
        />

        <View style={styles.section}>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.badge, styles.secondary]}>
            General
          </Text>
          <Toggle
            label="Distraction free"
            value={distractionFree}
            onChange={(on) => updateSettingsNow({ distractionFree: on })}
          />
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.rowTitle, styles.primary]}>
            Touch and hold
          </Text>
          <View style={styles.chips}>
            <Chip
              label="Speed"
              fill
              selected={speedCount}
              onPress={() => updateSettingsNow({ longPressSpeedCount: true })}
            />
            {LONG_PRESS_STEPS.map((n) => (
              <Chip
                key={n}
                label={String(n)}
                accessibilityLabel={`Jump by ${n}`}
                fill
                selected={!speedCount && step === n}
                onPress={() => updateSettingsNow({ longPressSpeedCount: false, longPressStep: n })}
              />
            ))}
          </View>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
            {speedCount
              ? 'Hold a seat half to count by one, speeding up the longer you hold.'
              : `Hold a seat half to jump by ${step} at a time.`}
          </Text>
        </View>

        <Row
          title="Create a pod"
          subtitle="Save a group of players for Quickstart from Pod"
          onPress={() => setPodOpen(true)}
        />

        <Row
          title="Style guide"
          subtitle="The colors, text and buttons the app uses"
          onPress={() => router.push('/style')}
        />

        <View style={styles.footer}>
          {isBeta ? <Badge label="Beta" /> : null}
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.tertiary]}>
            {version} ({build})
          </Text>
        </View>
      </SheetPage>
      <PodEditorSheet visible={podOpen} onClose={() => setPodOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.field },
  section: { gap: space.m },
  chips: { flexDirection: 'row', gap: space.s },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  tertiary: { color: color.text.tertiary },
  footer: { alignItems: 'center', gap: space.s },
});
