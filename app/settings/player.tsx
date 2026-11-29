import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  careerAverageFinishPlace,
  careerWinRatePercent,
  DEFAULT_ORANGE,
  splitCommanderStats,
  type RGB,
} from '../../src/rules';
import { deletePlayer, playerCommanderStats, savedPlayer, savePlayer } from '../../src/state';
import { Icon, SecondaryButton, SettingsSection, TextField, Toggle } from '../../src/ui/components';
import { tapFeedback } from '../../src/ui/feedback';
import { rgbToHex } from '../../src/ui/play/seatColors';
import { Swatches } from '../../src/ui/play/SeatColorSheet';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import {
  color,
  maxFontScale,
  numbers,
  opacity,
  space,
  stroke,
  tap,
  type,
} from '../../src/ui/theme';

const ICON = 16;

/**
 * Player editor: name, "This is me", seat colors, favorite commanders, recorded games and deck
 * links. Port of `ProfileEditorSheet` in `ProfilePodEditors.swift`. Saving never changes career
 * numbers. Searching for new favorites arrives with the commander search step.
 */
export default function PlayerEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [profile] = useState(() => (id ? savedPlayer(id) : undefined));
  const [name, setName] = useState(profile?.displayName ?? '');
  const [isCore, setIsCore] = useState(profile?.isCore ?? false);
  const [unified, setUnified] = useState(profile?.seatTextMatchesStroke ?? true);
  const [strokeColor, setStrokeColor] = useState<RGB>(profile?.seatStroke ?? DEFAULT_ORANGE);
  const [textColor, setTextColor] = useState<RGB>(profile?.seatText ?? DEFAULT_ORANGE);
  const [favorites, setFavorites] = useState<string[]>(() =>
    [...(profile?.favoriteCommanders ?? [])].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' }),
    ),
  );
  const [links, setLinks] = useState<string[]>(() =>
    profile && profile.deckLinks.length > 0 ? profile.deckLinks : [''],
  );
  const [stats] = useState(() =>
    profile ? splitCommanderStats(playerCommanderStats(profile.id)) : undefined,
  );
  const canSave = name.trim().length > 0;
  /** The one core player stays core; making someone else "me" moves it (exactly one "Me"). */
  const coreLocked = profile?.isCore === true;

  const save = () => {
    const saved = savePlayer({
      id: profile?.id,
      displayName: name,
      isCore,
      favoriteCommanders: favorites,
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

      <SettingsSection title="Favorite commanders" variant="outlined">
        {favorites.length === 0 ? (
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
            No favorites yet. Searching for commanders to add arrives with the commander search
            step.
          </Text>
        ) : (
          favorites.map((f) => (
            <View key={f} style={styles.favorite}>
              <Text
                maxFontSizeMultiplier={maxFontScale}
                numberOfLines={2}
                style={[type.rowTitle, styles.favoriteName]}
              >
                {f}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove favorite commander ${f}`}
                onPress={() => {
                  tapFeedback();
                  setFavorites((all) => all.filter((x) => x !== f));
                }}
                style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
              >
                <Icon name="trash" size={ICON} color={color.text.secondary} />
              </Pressable>
            </View>
          ))
        )}
        {favorites.length > 0 ? (
          <SecondaryButton label="Clear all favorites" onPress={() => setFavorites([])} />
        ) : null}
      </SettingsSection>

      {profile && stats ? (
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
              {stats.played.length > 0 ? (
                <View style={styles.group}>
                  <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.label]}>
                    Your commanders
                  </Text>
                  {stats.played.map((s) => (
                    <CommanderStat
                      key={s.key}
                      name={s.commanderName}
                      line={`W ${s.winsWith} · L ${s.lossesWith}`}
                    />
                  ))}
                </View>
              ) : null}
              {stats.lostTo.length > 0 ? (
                <View style={styles.group}>
                  <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.label]}>
                    Commanders you lost to
                  </Text>
                  {stats.lostTo.map((s) => (
                    <CommanderStat
                      key={s.key}
                      name={s.commanderName}
                      line={`Lost to ${s.lossesTo}`}
                    />
                  ))}
                </View>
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

function CommanderStat({ name, line }: { name: string; line: string }) {
  return (
    <View style={styles.commander} accessible accessibilityLabel={`${name}, ${line}`}>
      <Text
        maxFontSizeMultiplier={maxFontScale}
        numberOfLines={2}
        style={[type.rowTitle, styles.primary]}
      >
        {name}
      </Text>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, numbers, styles.secondary]}>
        {line}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: space.s,
    paddingTop: space.m,
    borderTopWidth: stroke.hairline,
    borderTopColor: color.line.subtle,
  },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  label: { color: color.text.secondary, fontWeight: '600' },
  favorite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    borderBottomWidth: stroke.hairline,
    borderBottomColor: color.line.subtle,
  },
  favoriteName: { flex: 1, color: color.text.primary },
  iconButton: {
    width: tap.minimum,
    height: tap.minimum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: opacity.pressed },
  stat: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.m,
  },
  commander: { gap: space.xs },
});
