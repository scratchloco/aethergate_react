import { router, useFocusEffect, usePathname } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { matchResultLine } from '../../src/rules';
import { finishedGames } from '../../src/state';
import { Badge, Icon } from '../../src/ui/components';
import { tapFeedback } from '../../src/ui/feedback';
import { formatMatchDate } from '../../src/ui/settings/dates';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { color, maxFontScale, opacity, space, stroke, tap, type } from '../../src/ui/theme';

const EMPTY_ICON = 44;
const CHEVRON = 14;

/**
 * Game History: finished games, newest first. Port of `GameHistoryView.swift`.
 * From the game menu it is its own sheet (Done); inside Settings it is a pushed page (Back).
 */
export default function GameHistory() {
  const [games, setGames] = useState(finishedGames);
  useFocusEffect(useCallback(() => setGames(finishedGames()), []));
  const inSettings = usePathname().startsWith('/settings');

  return (
    <SettingsPage
      title="Game history"
      back={inSettings}
      action={inSettings ? undefined : { label: 'Done', onPress: () => router.back() }}
    >
      {games.length === 0 ? (
        <View style={styles.empty}>
          <Icon name="history" size={EMPTY_ICON} color={color.text.secondary} />
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.cardTitle, styles.primary]}>
            No history yet
          </Text>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.center]}>
            Finished games appear here after someone wins the table.
          </Text>
        </View>
      ) : (
        <View>
          {games.map((m) => {
            const when = formatMatchDate(m.endedAt);
            const result = matchResultLine(m);
            const players = `${m.seats.length} players`;
            return (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                accessibilityLabel={[when, result, players, m.podGroupId ? 'Pod game' : '']
                  .filter(Boolean)
                  .join(', ')}
                onPress={() => {
                  tapFeedback();
                  router.push(
                    inSettings
                      ? `/settings/history-game?id=${encodeURIComponent(m.id)}`
                      : `/history/${encodeURIComponent(m.id)}`,
                  );
                }}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.rowText}>
                  <Text
                    maxFontSizeMultiplier={maxFontScale}
                    style={[type.rowTitle, styles.primary]}
                  >
                    {when}
                  </Text>
                  <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.primary]}>
                    {result}
                  </Text>
                  <View style={styles.meta}>
                    <Text
                      maxFontSizeMultiplier={maxFontScale}
                      style={[type.caption, styles.tertiary]}
                    >
                      {players}
                    </Text>
                    {m.podGroupId ? <Badge label="Pod" /> : null}
                  </View>
                </View>
                <Icon name="chevron" size={CHEVRON} color={color.text.tertiary} />
              </Pressable>
            );
          })}
        </View>
      )}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: space.s, paddingVertical: space.xxl },
  primary: { color: color.text.primary },
  tertiary: { color: color.text.tertiary },
  center: { color: color.text.secondary, textAlign: 'center' },
  row: {
    minHeight: tap.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingVertical: space.m,
    borderBottomWidth: stroke.hairline,
    borderBottomColor: color.line.subtle,
  },
  rowText: { flex: 1, gap: space.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  pressed: { opacity: opacity.pressed },
});
