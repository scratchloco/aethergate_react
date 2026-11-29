import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Row } from '../../src/ui/components';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { VersionFooter } from '../../src/ui/settings/VersionFooter';
import { space } from '../../src/ui/theme';

/**
 * Settings hub. Port of `SettingsView.swift`. Bug / Feedback arrives with the Firebase step;
 * the style guide row is for development builds only.
 */
export default function SettingsHub() {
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
          title="Pod People"
          subtitle="Your regulars, pods, and match stats."
          onPress={() => router.push('/settings/people')}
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
        {__DEV__ ? (
          <Row
            title="Style guide"
            subtitle="The colors, text and buttons the app uses (development builds only)"
            onPress={() => router.push('/settings/style')}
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
