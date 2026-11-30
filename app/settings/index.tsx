import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useSettings } from '../../src/state';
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
  return (
    <SettingsPage
      title="Settings"
      back={false}
      action={{ label: 'Done', onPress: () => router.back() }}
    >
      <View style={styles.rows}>
        <Row
          title="General"
          subtitle="Distraction-free mode, auto-death, and burst size."
          onPress={() => router.push('/settings/general')}
        />
        <Row
          title="People and Pods"
          subtitle="Your regulars, pods, and match stats."
          onPress={() => router.push('/settings/people')}
        />
        <Row
          title="Game History"
          subtitle="Finished games and who won them."
          onPress={() => router.push('/settings/history')}
        />
        <Row
          title="Play shortcuts"
          subtitle="Dice, timers, and burger-menu chaos."
          onPress={() => router.push('/settings/shortcuts')}
        />
        <Row
          title="Quips"
          subtitle="What we yell when you're slow or dead."
          onPress={() => router.push('/settings/quips')}
        />
        <Row
          title="Help"
          subtitle="Gestures, setup, and hidden table tricks."
          onPress={() => router.push('/settings/help')}
        />
        <Row
          title="Bug / Feedback"
          subtitle="Report a bug, share feedback, or request a feature. Sent directly to the team."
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
