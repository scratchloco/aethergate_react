import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  matchDurationLabel,
  matchEarlyEndLabel,
  matchTitle,
  type RecordedMatch,
  type RecordedMatchSeat,
} from '../../src/rules';
import { finishedGame, useVoiceText } from '../../src/state';
import { Icon, SettingsSection } from '../../src/ui/components';
import { formatMatchDate } from '../../src/ui/settings/dates';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { color, maxFontScale, numbers, space, type } from '../../src/ui/theme';

const CROWN = 14;

/** One finished game: summary, then each seat. Port of `GameHistoryDetailView`. */
export default function GameDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [match] = useState(() => finishedGame(id));
  const t = useVoiceText();

  if (!match) {
    return (
      <SettingsPage title="Match">
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.secondary]}>
          {t.matchMissing}
        </Text>
      </SettingsPage>
    );
  }

  const early = matchEarlyEndLabel(match);
  const seats = [...match.seats].sort((a, b) => a.sortIndex - b.sortIndex);
  return (
    <SettingsPage title={matchTitle(match)}>
      <SettingsSection title="Summary">
        <Labeled label="Ended" value={formatMatchDate(match.endedAt, 'long')} />
        <Labeled label="Duration" value={matchDurationLabel(match)} />
        {early ? <Labeled label="Result" value={early} /> : null}
        {match.podGroupId ? <Labeled label="Pod game" value="Yes" /> : null}
      </SettingsSection>
      <SettingsSection title="Players">
        {seats.map((seat) => (
          <SeatSummary
            key={`${seat.sortIndex}-${seat.playerId}`}
            seat={seat}
            match={match}
            isWinner={seat.playerId === match.winnerPlayerId}
          />
        ))}
      </SettingsSection>
    </SettingsPage>
  );
}

function Labeled({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.labeled} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.primary]}>
        {label}
      </Text>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.value]}>
        {value}
      </Text>
    </View>
  );
}

function SeatSummary({
  seat,
  match,
  isWinner,
}: {
  seat: RecordedMatchSeat;
  match: RecordedMatch;
  isWinner: boolean;
}) {
  const lines: { text: string; tone: 'secondary' | 'tertiary' | 'disabled' }[] = [
    { text: `Final life: ${seat.finalLife}`, tone: 'secondary' },
  ];
  if (seat.finishPlace !== undefined) {
    lines.push({
      text: `Place: ${seat.finishPlace} of ${Math.max(match.seats.length, 1)}`,
      tone: 'secondary',
    });
  }
  const losses = [
    seat.lostToCommanderDamage ? 'Commander loss' : '',
    seat.lostToToxicPoison ? 'Toxic loss' : '',
  ].filter(Boolean);
  if (losses.length > 0) lines.push({ text: losses.join('  '), tone: 'tertiary' });
  if (seat.commanderName?.trim()) {
    lines.push({ text: `Commander: ${seat.commanderName}`, tone: 'disabled' });
  }
  if (seat.linkedProfileId) lines.push({ text: 'Saved player · career stats', tone: 'disabled' });

  const title = `Seat ${seat.sortIndex + 1}: ${seat.displayName}`;
  return (
    <View
      style={styles.seat}
      accessible
      accessibilityLabel={[title, isWinner ? 'winner' : '', ...lines.map((l) => l.text)]
        .filter(Boolean)
        .join(', ')}
    >
      <View style={styles.seatTitle}>
        <Text
          maxFontSizeMultiplier={maxFontScale}
          style={[isWinner ? type.rowTitle : type.body, styles.primary]}
        >
          {title}
        </Text>
        {isWinner ? <Icon name="crown" size={CROWN} color={color.text.primary} /> : null}
      </View>
      {lines.map((l) => (
        <Text
          key={l.text}
          maxFontSizeMultiplier={maxFontScale}
          style={[type.caption, numbers, styles[l.tone]]}
        >
          {l.text}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  tertiary: { color: color.text.tertiary },
  disabled: { color: color.text.disabled },
  value: { color: color.text.secondary, flexShrink: 1, textAlign: 'right' },
  labeled: { flexDirection: 'row', justifyContent: 'space-between', gap: space.m },
  seat: { gap: space.xs },
  seatTitle: { flexDirection: 'row', alignItems: 'center', gap: space.s },
});
