import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { careerSummaryCaption } from '../../src/rules';
import { savedPlayers } from '../../src/state';
import { Badge, Row } from '../../src/ui/components';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { color, maxFontScale, space, type } from '../../src/ui/theme';

/**
 * Player Manager: every saved player A to Z with a "Me" badge and career line; + adds one.
 * Port of `PlayerEditorView` in `ProfilePodEditors.swift`. Delete is in the player editor
 * (Swift: swipe to delete).
 */
export default function PlayerManager() {
  const [players, setPlayers] = useState(savedPlayers);
  useFocusEffect(useCallback(() => setPlayers(savedPlayers()), []));

  return (
    <SettingsPage
      title="Player Manager"
      action={{ label: 'Add player', icon: 'plus', onPress: () => router.push('/settings/player') }}
    >
      <View style={styles.list}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={maxFontScale}
          style={[type.badge, styles.secondary]}
        >
          Saved players
        </Text>
        {players.map((p) => {
          const caption = careerSummaryCaption(p.career);
          return (
            <Row
              key={p.id}
              title={p.displayName}
              subtitle={caption || undefined}
              accessibilityLabel={[p.displayName, p.isCore ? 'me' : '', caption]
                .filter(Boolean)
                .join(', ')}
              trailing={p.isCore ? <Badge label="Me" /> : null}
              onPress={() => router.push(`/settings/player?id=${encodeURIComponent(p.id)}`)}
            />
          );
        })}
      </View>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.s },
  secondary: { color: color.text.secondary },
});
