import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import {
  careerAverageFinishPlace,
  careerWinRatePercent,
  DEFAULT_ORANGE,
  type RGB,
} from '../../src/rules';
import { deletePlayer, savedPlayer, savePlayer } from '../../src/state';
import { SecondaryButton, SettingsSection, TextField, Toggle } from '../../src/ui/components';
import { rgbToHex } from '../../src/ui/play/seatColors';
import { Swatches } from '../../src/ui/play/SeatColorSheet';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { color, maxFontScale, numbers, space, type } from '../../src/ui/theme';

/**
 * Player editor: name, "This is me", seat colors, recorded games and deck links. Port of
 * `ProfileEditorSheet` in `ProfilePodEditors.swift`. Saving never changes career numbers.
 * Swift's favorite commanders and per-commander stats are left out: commander selection is
 * not part of the rebuild.
 */
export default function PlayerEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [profile] = useState(() => (id ? savedPlayer(id) : undefined));
  const [name, setName] = useState(profile?.displayName ?? '');
  const [isCore, setIsCore] = useState(profile?.isCore ?? false);
  const [unified, setUnified] = useState(profile?.seatTextMatchesStroke ?? true);
  const [strokeColor, setStrokeColor] = useState<RGB>(profile?.seatStroke ?? DEFAULT_ORANGE);
  const [textColor, setTextColor] = useState<RGB>(profile?.seatText ?? DEFAULT_ORANGE);
  const [links, setLinks] = useState<string[]>(() =>
    profile && profile.deckLinks.length > 0 ? profile.deckLinks : [''],
  );
  const canSave = name.trim().length > 0;
  /** The one core player stays core; making someone else "me" moves it (exactly one "Me"). */
  const coreLocked = profile?.isCore === true;

  const save = () => {
    const saved = savePlayer({
      id: profile?.id,
      displayName: name,
      isCore,
      // Kept as saved; commander selection is not part of the rebuild.
      favoriteCommanders: profile?.favoriteCommanders,
      deckLinks: links,
      seatStroke: strokeColor,
      seatText: unified ? strokeColor : textColor,
      seatTextMatchesStroke: unified,
    });
    if (saved) router.back();
  };

  const remove = () => {
    if (!profile) return;
    Alert.alert(
      `Delete ${profile.displayName}?`,
      'Their recorded games stay in Game History. Pods with this player get an empty seat.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deletePlayer(profile.id);
            router.back();
          },
        },
      ],
    );
  };

  return (
    <SettingsPage
      title={profile ? 'Edit player' : 'New player'}
      back={{ label: 'Cancel', onPress: () => router.back() }}
      action={{ label: 'Save', onPress: save, disabled: !canSave }}
    >
      <SettingsSection title="Profile" variant="outlined">
        <TextField
          label="Player name"
          placeholder="Player name"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          autoCorrect={false}
          autoFocus={!profile}
        />
        <Toggle
          label="This is me (core profile)"
          value={isCore}
          disabled={coreLocked}
          hint={
            coreLocked
              ? 'To change who is you, turn this on for another player.'
              : 'Makes this player the core "Me" profile.'
          }
          onChange={setIsCore}
        />
        {coreLocked ? (
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
            To change who is you, turn this on for another player.
          </Text>
        ) : null}
      </SettingsSection>

      <SettingsSection title="Seat color (play table)" variant="outlined">
        <Toggle
          label="Same color for outline and text"
          value={unified}
          tint={rgbToHex(strokeColor)}
          onChange={(on) => {
            setUnified(on);
            setTextColor(strokeColor);
          }}
        />
        <Swatches
          title="Seat outline"
          value={strokeColor}
          onChange={(c) => {
            setStrokeColor(c);
            if (unified) setTextColor(c);
          }}
        />
        {unified ? null : (
          <Swatches title="Life & name" value={textColor} onChange={setTextColor} />
        )}
      </SettingsSection>

      {profile ? (
        <SettingsSection title="Recorded games" variant="outlined">
          {profile.career.matchesPlayed === 0 ? (
            <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
              Stats build when you complete games with this player linked to a seat. Wins use
              last-player-standing rules.
            </Text>
          ) : (
            <>
              <Stat label="Played" value={String(profile.career.matchesPlayed)} />
              <Stat label="Wins" value={String(profile.career.wins)} />
              <Stat label="Losses" value={String(profile.career.losses)} />
              {careerWinRatePercent(profile.career) !== undefined ? (
                <Stat label="Win rate" value={`${careerWinRatePercent(profile.career)}%`} />
              ) : null}
              {careerAverageFinishPlace(profile.career) !== undefined ? (
                <Stat
                  label="Avg place"
                  value={`${careerAverageFinishPlace(profile.career)!.toFixed(1)} (lower is better)`}
                />
              ) : null}
            </>
          )}
        </SettingsSection>
      ) : null}

      <SettingsSection title="Deck links (Moxfield / Archidekt)" variant="outlined">
        {links.map((link, i) => (
          <TextField
            key={i}
            label={`Deck link URL ${i + 1}`}
            placeholder="Deck URL"
            value={link}
            onChangeText={(v) => setLinks((all) => all.map((x, j) => (j === i ? v : x)))}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
        ))}
        <SecondaryButton
          icon="plus"
          label="Add link"
          onPress={() => setLinks((all) => [...all, ''])}
        />
      </SettingsSection>

      {profile && !profile.isCore ? (
        <SecondaryButton destructive icon="trash" label="Delete player" onPress={remove} />
      ) : null}
    </SettingsPage>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.secondary]}>
        {label}
      </Text>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.rowTitle, numbers, styles.primary]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },

  stat: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.m,
  },
});
