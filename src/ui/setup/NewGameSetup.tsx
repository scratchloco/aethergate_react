/**
 * New Game Setup: player count, Two-Headed Giant (4 or 6 players), starting life (presets or
 * any number), table layout, Avoid Dynamic Island, and
 * who sits in each seat (Guest or a saved player). Start builds the game. Quickstart from Pod
 * (at the top) skips all of that and starts with a saved pod. Port of the
 * configure step in `SessionLaunchView.swift`. Opens from the launch screen (4 players)
 * and from the table's Menu (current player count).
 *
 * Swift also had Choose Commander per seat; commander selection is not part of the rebuild.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  DEFAULT_STARTING_LIFE,
  MAX_PLAYERS,
  MIN_PLAYERS,
  supportsTwoHeadedGiant,
  tableLayoutInfo,
  TEAM_POISON_LETHAL,
  TWO_HEADED_GIANT_LIFE,
} from '../../rules';
import {
  layoutStyleFor,
  savedPlayers,
  updateSettingsNow,
  useSettings,
  type GameSetup,
  type Pod,
} from '../../state';
import {
  ActionCard,
  Chip,
  Icon,
  PrimaryButton,
  Row,
  Sheet,
  SheetPage,
  Stepper,
  Toggle,
} from '../components';
import { tapFeedback } from '../feedback';
import { TableLayoutPicker } from '../TableLayoutPicker';
import { color, maxFontScale, opacity, radius, space, stroke, tap, type } from '../theme';
import { NewPlayerPage } from './NewPlayerPage';
import { SeatDropdown } from './SeatDropdown';
import { PodPickerPage } from './SelectPodSheet';
import { isLifePreset, LIFE_PRESETS, resizeSeats } from './setupSeats';

const PLAYER_COUNTS = [2, 3, 4, 5, 6] as const;
export const MANUAL_LIFE = { min: 1, max: 500 } as const;
const PENCIL = 18;

type Page =
  | { name: 'setup' }
  | { name: 'life' }
  | { name: 'layout' }
  | { name: 'pods' }
  | { name: 'newPlayer'; seat: number };

type Props = {
  initialPlayerCount?: number;
  onClose: () => void;
  onStart: (setup: GameSetup) => void;
  /** Quickstart from Pod. Returns why the pod cannot start, or undefined once it has. */
  onQuickstart: (pod: Pod) => string | undefined;
};

/** The `/new-game` sheet. A fresh route each time, so every field resets (as in Swift). */
export function NewGameSetup({ initialPlayerCount = 4, ...rest }: Props) {
  return (
    <Sheet>
      <SetupFlow initialPlayerCount={initialPlayerCount} {...rest} />
    </Sheet>
  );
}

function SetupFlow({ initialPlayerCount, onClose, onStart, onQuickstart }: Required<Props>) {
  const startCount = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, initialPlayerCount));
  const [page, setPage] = useState<Page>({ name: 'setup' });
  const [count, setCount] = useState(startCount);
  const [life, setLife] = useState<number>(DEFAULT_STARTING_LIFE);
  const [manualLife, setManualLife] = useState<number>(DEFAULT_STARTING_LIFE);
  const [teamsChosen, setTeamsChosen] = useState(false);
  // Remembered while switching counts, but only on at 4 or 6.
  const teams = teamsChosen && supportsTwoHeadedGiant(count);
  const startLife = teams ? TWO_HEADED_GIANT_LIFE : life;
  const [seats, setSeats] = useState<(string | undefined)[]>(() => resizeSeats([], startCount));
  // Read when the setup opens and after adding someone.
  const [players, setPlayers] = useState(savedPlayers);
  const layoutStyle = useSettings((s) => layoutStyleFor(s, count));
  const avoidIsland = useSettings((s) => s.avoidDynamicIsland);
  const topClock = useSettings((s) => s.topGameClock);
  const [podError, setPodError] = useState<string>();
  // The seat whose player dropdown is open (one at a time).
  const [openSeat, setOpenSeat] = useState<number>();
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
    case 'pods':
      return (
        <PodPickerPage
          error={podError}
          onBack={() => {
            setPodError(undefined);
            toSetup();
          }}
          onPick={(pod) => setPodError(onQuickstart(pod))}
        />
      );
    case 'newPlayer':
      return (
        <NewPlayerPage
          onBack={toSetup}
          onSaved={(profile) => {
            setPlayers(savedPlayers());
            setSeat(page.seat, profile.id);
            setOpenSeat(undefined);
            toSetup();
          }}
        />
      );
    case 'setup':
      break;
  }

  return (
    <SheetPage
      title="New Game Setup"
      back={{ label: 'Back', onPress: onClose }}
      action={{
        label: 'Start',
        accessibilityHint: teams
          ? `Starts a ${count} player Two-Headed Giant game, teams at ${startLife} life`
          : `Starts a ${count} player game at ${life} life`,
        onPress: () =>
          onStart({
            playerCount: count,
            startingLife: startLife,
            seatProfileIds: seats,
            twoHeadedGiant: teams,
          }),
      }}
    >
      <ActionCard
        icon="pod"
        title="Quickstart from Pod"
        subtitle="Skip setup and start with a saved pod."
        accessibilityLabel="Quickstart from Pod. Opens your saved pods; picking one starts the game."
        onPress={() => setPage({ name: 'pods' })}
      />

      <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.secondary]}>
        Or configure seats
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

        {supportsTwoHeadedGiant(count) ? (
          <>
            <Toggle
              label="Two-Headed Giant"
              value={teams}
              hint="Pairs neighboring seats into teams that share life and poison"
              onChange={(on) => {
                tapFeedback();
                setTeamsChosen(on);
              }}
            />
            {teams ? (
              <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
                Seats {teamPairs(count)} are teams. Each team shares {TWO_HEADED_GIANT_LIFE} life
                and loses at {TEAM_POISON_LETHAL} poison. Commander damage stays per player.
              </Text>
            ) : null}
          </>
        ) : null}

        {teams ? null : <Label text="Starting life" />}
        {teams ? null : (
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
        )}
        {teams || isLifePreset(life) ? null : (
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
            Starting life: {life}
          </Text>
        )}

        {teams ? null : (
          <>
            <Label text="Table layout" />
            <Row
              title={`${count} players: ${tableLayoutInfo(layoutStyle, count).title}`}
              subtitle="Choose the table geometry for this player count."
              accessibilityLabel={`Table layout, ${count} players: ${tableLayoutInfo(layoutStyle, count).spokenTitle}`}
              onPress={() => setPage({ name: 'layout' })}
            />
          </>
        )}
        <Toggle
          label="Avoid Dynamic Island"
          value={avoidIsland}
          hint="Moves the top of the table down so no seat sits under the Dynamic Island"
          onChange={(on) => {
            tapFeedback();
            updateSettingsNow({ avoidDynamicIsland: on });
          }}
        />
        {avoidIsland ? (
          <Toggle
            label="Game time beside the island"
            value={topClock}
            hint="Shows Game Time left of the Dynamic Island and the running clock on its right"
            onChange={(on) => {
              tapFeedback();
              updateSettingsNow({ topGameClock: on });
            }}
          />
        ) : null}
      </View>

      {seats.map((id, seat) => (
        <View key={seat} style={[styles.seat, seat > 0 && styles.seatDivider]}>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.seatLabel]}>
            Seat {seat + 1}
          </Text>
          <SeatDropdown
            seat={seat}
            players={players}
            selectedId={id}
            open={openSeat === seat}
            onToggle={() => setOpenSeat(openSeat === seat ? undefined : seat)}
            onPick={(profileId) => {
              setSeat(seat, profileId);
              setOpenSeat(undefined);
            }}
            onAdd={() => setPage({ name: 'newPlayer', seat })}
          />
        </View>
      ))}
    </SheetPage>
  );
}

/** "1 and 2, 3 and 4" */
function teamPairs(count: number): string {
  const pairs: string[] = [];
  for (let i = 1; i < count; i += 2) pairs.push(`${i} and ${i + 1}`);
  return pairs.join(', ');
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
});
