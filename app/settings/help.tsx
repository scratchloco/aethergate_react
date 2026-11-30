import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { requestSwipeHintReplay } from '../../src/state';
import { Row, SectionFooter } from '../../src/ui/components';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { color, maxFontScale, space, type } from '../../src/ui/theme';

/** Settings > Help. Port of `HelpView.swift`. */
export default function HelpScreen() {
  const [queued, setQueued] = useState(false);
  return (
    <SettingsPage title="Help">
      <View style={styles.rows}>
        <Row
          title="Start a game"
          accessibilityHint="New table, pod quickstart, or resume."
          onPress={() => router.push('/settings/help-start')}
        />
        <Row
          title="At the table"
          accessibilityHint="Life, swipes, and the center menu."
          onPress={() => router.push('/settings/help-table')}
        />
        <Row
          title="Rules"
          accessibilityHint="When someone is actually eliminated."
          onPress={() => router.push('/settings/help-rules')}
        />
        <Row
          title="Replay seat swipe hint"
          accessibilityHint="Replay the seat swipe and hub shortcut hints on your next visit to the table."
          chevron={false}
          onPress={() => {
            requestSwipeHintReplay();
            setQueued(true);
          }}
        />
        {queued ? (
          <Text
            accessibilityLiveRegion="polite"
            maxFontSizeMultiplier={maxFontScale}
            style={[type.caption, styles.secondary]}
          >
            Queued. Return to the game to see it.
          </Text>
        ) : null}
      </View>
      <SectionFooter text="Stats update when one player remains. Open Game History from the game menu." />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  rows: { gap: space.m },
  secondary: { color: color.text.secondary },
});
