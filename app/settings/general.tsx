import { StyleSheet, Text, View } from 'react-native';

import { LONG_PRESS_STEPS, updateSettingsNow, useSettings, useVoiceText } from '../../src/state';
import { Chip, SectionFooter, SettingsSection, Toggle } from '../../src/ui/components';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { color, maxFontScale, space, type } from '../../src/ui/theme';

/** Settings > General. Port of `SettingsGeneralView.swift`, plus the Clean voice toggle (two voices). */
export default function GeneralSettings() {
  const distractionFree = useSettings((s) => s.distractionFree);
  const autoDeath = useSettings((s) => s.autoDeath);
  const speedCount = useSettings((s) => s.longPressSpeedCount);
  const step = useSettings((s) => s.longPressStep);
  const cleanVoice = useSettings((s) => s.cleanVoice);
  const t = useVoiceText();

  return (
    <SettingsPage title="General">
      <SettingsSection title="Voice" footer={t.cleanVoiceHint}>
        <Toggle
          label="Clean voice"
          value={cleanVoice}
          hint="Switches the app's text and quips to a polite tone. Rules and buttons don't change."
          onChange={(on) => updateSettingsNow({ cleanVoice: on })}
        />
      </SettingsSection>
      <SettingsSection title="Table">
        <Toggle
          label="Distraction free"
          value={distractionFree}
          hint="Each seat shows a bigger life total and poison when above 0, without plus or minus hints or player name. Commander and toxic modes keep their controls."
          onChange={(on) => updateSettingsNow({ distractionFree: on })}
        />
        <Toggle
          label="Auto-death"
          value={autoDeath}
          hint="When on, dropping to zero life immediately shows the defeat quip."
          onChange={(on) => updateSettingsNow({ autoDeath: on })}
        />
        <View style={styles.group}>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.rowTitle, styles.primary]}>
            Touch and hold
          </Text>
          <View style={styles.chips}>
            <Chip
              label="Speed"
              accessibilityLabel="Speed count"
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
              ? 'Counts by 1 and gets faster the longer you hold.'
              : `Jumps by ${step} every half second while you hold.`}
          </Text>
        </View>
      </SettingsSection>
      <SectionFooter text={t.generalFooter} />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.s },
  chips: { flexDirection: 'row', gap: space.s },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
});
