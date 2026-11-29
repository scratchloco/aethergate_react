/**
 * New Game Setup: player count, starting life (presets or any number), table layout, and
 * who sits in each seat (Guest or a saved player). Start builds the game. Port of the
 * configure step in `SessionLaunchView.swift`. Opens from the launch screen (4 players)
 * and from the table's Menu (current player count).
 *
 * Choose Commander is shown but stays off until commander search arrives (Scryfall step).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DEFAULT_STARTING_LIFE, MAX_PLAYERS, MIN_PLAYERS, TABLE_LAYOUT_INFO } from '../../rules';
import { layoutStyleFor, savedPlayers, useSettings, type GameSetup } from '../../state';
import {
  Chip,
  Icon,
  PrimaryButton,
  Row,
  SecondaryButton,
  Sheet,
  SheetPage,
  Stepper,
} from '../components';
import { tapFeedback } from '../feedback';
import { TableLayoutPicker } from '../TableLayoutPicker';
import { color, maxFontScale, opacity, radius, space, stroke, tap, type } from '../theme';
import { NewPlayerPage } from './NewPlayerPage';
import { PlayerPickerPage } from './PlayerPickerPage';
import { isLifePreset, LIFE_PRESETS, resizeSeats } from './setupSeats';

const PLAYER_COUNTS = [2, 3, 4, 5, 6] as const;
export const MANUAL_LIFE = { min: 1, max: 500 } as const;
const PENCIL = 18;

type Page =
  | { name: 'setup' }
  | { name: 'life' }
  | { name: 'layout' }
  | { name: 'pickPlayer'; seat: number }
  | { name: 'newPlayer'; seat: number };

type Props = {
  visible: boolean;
  initialPlayerCount?: number;
  onClose: () => void;
  onStart: (setup: GameSetup) => void;
};

export function NewGameSetup({ visible, initialPlayerCount = 4, onClose, onStart }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      {/* Mounted only while open, so each opening starts fresh (Swift resets every field). */}
      {visible ? (
        <SetupFlow initialPlayerCount={initialPlayerCount} onClose={onClose} onStart={onStart} />
      ) : null}
    </Sheet>
  );
}

function SetupFlow({
  initialPlayerCount,
  onClose,
  onStart,
}: {
  initialPlayerCount: number;
  onClose: () => void;
  onStart: (setup: GameSetup) => void;
}) {
  const startCount = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, initialPlayerCount));
  const [page, setPage] = useState<Page>({ name: 'setup' });
  const [count, setCount] = useState(startCount);
  const [life, setLife] = useState<number>(DEFAULT_STARTING_LIFE);
  const [manualLife, setManualLife] = useState<number>(DEFAULT_STARTING_LIFE);
  const [seats, setSeats] = useState<(string | undefined)[]>(() => resizeSeats([], startCount));
  // Read when the setup opens and after adding someone.
  const [players, setPlayers] = useState(savedPlayers);
  const layoutStyle = useSettings((s) => layoutStyleFor(s, count));
  const toSetup = () => setPage({ name: 'setup' });

  const setSeat = (seat: number, profileId: string | undefined) =>
    setSeats((prev) => prev.map((id, i) => (i === seat ? profileId : id)));

  switch (page.name) {
    case 'life':
      return (
        <SheetPage title="Starting life" back={{ label: 'Back', onPress: toSetup }}>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.secondary]}>
            Choose any starting life for this game.
          </Text>
          <Stepper
            label="Starting life"
            value={manualLife}
            min={MANUAL_LIFE.min}
            max={MANUAL_LIFE.max}
            onChange={setManualLife}
          />
          <PrimaryButton
            label="Apply"
            onPress={() => {
              setLife(manualLife);
              toSetup();
            }}
          />
        </SheetPage>
      );
    case 'layout':
      return <TableLayoutPicker playerCount={count} onDone={toSetup} />;
    case 'pickPlayer':
      return (
        <PlayerPickerPage
          players={players}
          selectedId={seats[page.seat]}
          noneLabel="Guest"
          onBack={toSetup}
          onAdd={() => setPage({ name: 'newPlayer', seat: page.seat })}
          onPick={(id) => {
            setSeat(page.seat, id);
            toSetup();
          }}
        />
      );
    case 'newPlayer':
      return (
        <NewPlayerPage
          onBack={() => setPage({ name: 'pickPlayer', seat: page.seat })}
          onSaved={(profile) => {
            setPlayers(savedPlayers());
            setSeat(page.seat, profile.id);
            toSetup();
          }}
        />
      );
    case 'setup':
      break;
  }

  const nameOf = (id: string | undefined) =>
    (id && players.find((p) => p.id === id)?.displayName) || 'Guest';

  return (
    <SheetPage
      title="New Game Setup"
      back={{ label: 'Back', onPress: onClose }}
      action={{
        label: 'Start',
        accessibilityHint: `Starts a ${count} player game at ${life} life`,
        onPress: () => onStart({ playerCount: count, startingLife: life, seatProfileIds: seats }),
      }}
    >
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.secondary]}>
        Configure seats
      </Text>

      <View style={styles.group}>
        <Label text="Player count" />
        <View style={styles.chips}>
          {PLAYER_COUNTS.map((n) => (
            <Chip
              key={n}
              label={String(n)}
              accessibilityLabel={`${n} players`}
              selected={n === count}
              fill
              onPress={() => {
                setCount(n);
                setSeats((prev) => resizeSeats(prev, n));
              }}
            />
          ))}
        </View>

        <Label text="Starting life" />
        <View style={styles.chips}>
          {LIFE_PRESETS.map((n) => (
            <Chip
              key={n}
              label={String(n)}
              accessibilityLabel={`${n} starting life`}
              selected={n === life}
              fill
              onPress={() => {
                setLife(n);
                setManualLife(n);
              }}
            />
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Adjust starting life manually"
            accessibilityValue={{ text: `${life}` }}
            onPress={() => {
              tapFeedback();
              setManualLife(life);
              setPage({ name: 'life' });
            }}
            style={({ pressed }) => [
              styles.pencil,
              !isLifePreset(life) && styles.pencilSelected,
              pressed && styles.pressed,
            ]}
          >
            <Icon name="pencil" size={PENCIL} color={color.text.primary} />
          </Pressable>
        </View>
        {isLifePreset(life) ? null : (
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
            Starting life: {life}
          </Text>
        )}

        <Label text="Table layout" />
        <Row
          title={`${count} players: ${TABLE_LAYOUT_INFO[layoutStyle].title}`}
          subtitle="Choose the table geometry for this player count."
          accessibilityLabel={`Table layout, ${count} players: ${TABLE_LAYOUT_INFO[layoutStyle].title}`}
          onPress={() => setPage({ name: 'layout' })}
        />
      </View>

      {seats.map((id, seat) => (
        <View key={seat} style={[styles.seat, seat > 0 && styles.seatDivider]}>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.seatLabel]}>
            Seat {seat + 1}
          </Text>
          <View style={styles.seatRow}>
            <View style={styles.seatPlayer}>
              <Row
                title={nameOf(id)}
                accessibilityLabel={`Seat ${seat + 1} player: ${nameOf(id)}`}
                accessibilityHint="Choose Guest or a saved player for this seat."
                onPress={() => setPage({ name: 'pickPlayer', seat })}
              />
            </View>
            {/* Wraps to two lines on narrow phones so the player name never gets squeezed. */}
            <View style={styles.seatCommander}>
              <SecondaryButton
                disabled
                label="Choose Commander"
                accessibilityHint="Commander search arrives in a later update."
                onPress={() => {}}
              />
            </View>
          </View>
        </View>
      ))}
    </SheetPage>
  );
}

function Label({ text }: { text: string }) {
  return (
    <Text maxFontSizeMultiplier={maxFontScale} style={[type.rowTitle, styles.label]}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  secondary: { color: color.text.secondary },
  group: { gap: space.m },
  label: { color: color.text.primary, paddingTop: space.xs },
  chips: { flexDirection: 'row', gap: space.s },
  pencil: {
    minWidth: tap.iconButton,
    minHeight: tap.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
  },
  pencilSelected: { borderWidth: stroke.selected, borderColor: color.line.strong },
  pressed: { opacity: opacity.pressed },
  seat: { gap: space.m, paddingTop: space.s },
  seatDivider: {
    borderTopWidth: stroke.hairline,
    borderTopColor: color.line.subtle,
    paddingTop: space.xl,
  },
  seatLabel: { color: color.text.secondary, fontWeight: '600' },
  seatRow: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  seatPlayer: { flex: 1, minWidth: '40%' },
  seatCommander: { flexShrink: 1 },
});
