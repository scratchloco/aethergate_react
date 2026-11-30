import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useSettings, useVoiceText } from '../../src/state';
import { Row } from '../../src/ui/components';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { VersionFooter } from '../../src/ui/settings/VersionFooter';
import { space } from '../../src/ui/theme';

/**
 * Settings hub. Port of `SettingsView.swift`.
 * Developer Settings (with the style guide) shows only once Dev Mode is on: tap the version
 * number 5 times.
 */
export default function SettingsHub() {
  const devMode = useSettings((s) => s.devModeEnabled);
  const t = useVoiceText();
  return (
    <SettingsPage
      title="Settings"
      back={false}
      action={{ label: 'Done', onPress: () => router.back() }}
    >
      <View style={styles.rows}>
        <Row
          title="General"
          subtitle={t.settingsGeneral}
          onPress={() => router.push('/settings/general')}
        />
        <Row
          title="Pod People"
          subtitle={t.settingsPeople}
          onPress={() => router.push('/settings/people')}
        />
        <Row
          title="Game History"
          subtitle={t.settingsHistory}
          onPress={() => router.push('/history')}
        />
        <Row
          title="Play shortcuts"
          subtitle={t.settingsShortcuts}
          onPress={() => router.push('/settings/shortcuts')}
        />
        <Row
          title="Quips"
          subtitle={t.settingsQuips}
          onPress={() => router.push('/settings/quips')}
        />
        <Row title="Help" subtitle={t.settingsHelp} onPress={() => router.push('/settings/help')} />
        <Row
          title="Bug / Feedback"
          subtitle={t.settingsFeedback}
          accessibilityLabel="Bug and feedback. Report a bug, share feedback, or request a feature."
          onPress={() => router.push('/settings/feedback')}
        />
        {devMode ? (
          <Row
            title="Developer Settings"
            subtitle="Internal tools, like the style guide."
            onPress={() => router.push('/settings/developer')}
          />
        ) : null}
      </View>
      <VersionFooter />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  rows: { gap: space.m },
});
