/**
 * The table being played. Every change goes through `apply`, which runs a rule,
 * records or takes back the finished game when the match might have ended, and
 * saves the table so it survives the app being closed (blueprint decision 3).
 */
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import {
  applySavedProfileToSeat,
  createEnv,
  createGame,
  DEFEAT_QUIPS,
  FALLBACK_DEATH_QUIP,
  FALLBACK_GO_LAST_QUIP,
  FALLBACK_PACE_QUIP,
  FALLBACK_VICTORY_QUIP,
  GO_LAST_QUIPS,
  PACE_QUIPS,
  flushPendingDeathsForAutoDeathOn,
  hasMatchProgress,
  isResumable,
  pickQuip,
  restoreGame,
  seatingFromProfiles,
  serializeGame,
  type EarlyEndChoice,
  type GameState,
  type RecordedMatch,
  type RulesEnv,
  VICTORY_QUIPS,
} from '../rules';
import { KEYS } from '../storage/keys';
import { recordEarlyEnd, syncMatchRecord } from '../storage/matches';
import { getPod, podPlayerIds } from '../storage/pods';
import { getProfile } from '../storage/profiles';
import { getLastPodId, setForceConfigureNewGame, setLastPodId } from '../storage/sessionPrefs';
import { services } from './services';
import { onSettingsChange, settingsStore } from './settingsStore';

/** Wait this long after the last change before writing the table (blueprint: 500 ms). */
export const SAVE_DEBOUNCE_MS = 500;

export const POD_TOO_SMALL_MESSAGE = 'That pod needs at least two people with seats assigned.';

type GameStore = {
  game?: GameState;
  /** The last game this table saved to history (for the victory screen and analytics). */
  lastRecorded?: RecordedMatch;
};

export const gameStore = createStore<GameStore>()(() => ({}));

export function useGame<T>(select: (game: GameState | undefined) => T): T {
  return useStore(gameStore, (s) => select(s.game));
}

/** The rules' view of the outside world: current settings, clock and ids. */
export function rulesEnv(): RulesEnv {
  const { now, newId } = services();
  const { autoDeath, allowNSFWQuips } = settingsStore.getState().settings;
  return createEnv({
    autoDeath,
    now,
    newId,
    randomDeathQuip: () => pickQuip(DEFEAT_QUIPS, allowNSFWQuips, FALLBACK_DEATH_QUIP),
  });
}

/** A line for the victory screen. */
export function randomVictoryQuip(): string {
  const { allowNSFWQuips } = settingsStore.getState().settings;
  return pickQuip(VICTORY_QUIPS, allowNSFWQuips, FALLBACK_VICTORY_QUIP);
}

/** A line for the pace nudge. */
export function randomPaceQuip(): string {
  const { allowNSFWQuips } = settingsStore.getState().settings;
  return pickQuip(PACE_QUIPS, allowNSFWQuips, FALLBACK_PACE_QUIP);
}

/** A line for a seat that has to go last in the go-first roulette. */
export function randomGoLastQuip(): string {
  const { allowNSFWQuips } = settingsStore.getState().settings;
  return pickQuip(GO_LAST_QUIPS, allowNSFWQuips, FALLBACK_GO_LAST_QUIP);
}

// ---- Saving the table in progress ----

let saveTimer: ReturnType<typeof setTimeout> | undefined;

/** Worth offering as Resume Game: two or more still standing and something has happened. */
export function isWorthResuming(game: GameState): boolean {
  return isResumable(game) && hasMatchProgress(game);
}

function writeSavedGame(game: GameState | undefined): void {
  const { kv } = services();
  if (game && isWorthResuming(game)) kv.setString(KEYS.gameInProgress, serializeGame(game));
  else kv.remove(KEYS.gameInProgress);
}

function scheduleSave(): void {
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = undefined;
    writeSavedGame(gameStore.getState().game);
  }, SAVE_DEBOUNCE_MS);
}

/** Writes a waiting save right away. Call when the app goes to the background. */
export function flushSavedGame(): void {
  if (saveTimer === undefined) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  writeSavedGame(gameStore.getState().game);
}

function cancelPendingSave(): void {
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = undefined;
}

/** The saved table, if there is one worth resuming. */
export function readSavedGame(): GameState | undefined {
  const game = restoreGame(services().kv.getString(KEYS.gameInProgress));
  return game && isWorthResuming(game) ? game : undefined;
}

export function clearSavedGame(): void {
  cancelPendingSave();
  services().kv.remove(KEYS.gameInProgress);
}

// ---- Changing the table ----

function setGame(next: GameState, previous: GameState | undefined): void {
  let lastRecorded = gameStore.getState().lastRecorded;
  if (previous && next.matchLifecycleTick !== previous.matchLifecycleTick) {
    const { db, now, newId } = services();
    const outcome = syncMatchRecord(db, next, { now, newId });
    if (outcome.recorded) lastRecorded = outcome.recorded;
    if (outcome.retracted && lastRecorded?.id === outcome.retracted.id) lastRecorded = undefined;
  }
  gameStore.setState({ game: next, lastRecorded });
  scheduleSave();
}

/** Runs one rule on the table, e.g. `applyGame((g, env) => adjustLife(g, 0, -1, env))`. */
export function applyGame(change: (game: GameState, env: RulesEnv) => GameState): void {
  const previous = gameStore.getState().game;
  if (!previous) return;
  const next = change(previous, rulesEnv());
  if (next !== previous) setGame(next, previous);
}

/**
 * "Who won?" before resetting an unfinished game: saves it with the picked winner or
 * as a draw (`skip` saves nothing). Then apply the reset the table asked for.
 */
export function recordEarlyEndForCurrentGame(choice: EarlyEndChoice): RecordedMatch | undefined {
  const game = gameStore.getState().game;
  if (!game) return undefined;
  const { db, now, newId } = services();
  const recorded = recordEarlyEnd(db, game, choice, { now, newId });
  if (recorded) gameStore.setState({ lastRecorded: recorded });
  return recorded;
}

// ---- Starting and leaving ----

function begin(game: GameState): void {
  clearSavedGame();
  gameStore.setState({ game, lastRecorded: undefined });
}

/** New Game: guest seats. */
export function startNewGame(options: { playerCount?: number; startingLife?: number } = {}): void {
  begin(createGame(rulesEnv(), options));
}

/** Starts an already-built table (New Game Setup with players and commanders picked). */
export function startPreparedGame(game: GameState): void {
  begin(game);
}

/** What New Game Setup collected. A seat without a profile id plays as a guest. */
export type GameSetup = {
  playerCount: number;
  startingLife: number;
  seatProfileIds: (string | undefined)[];
};

/**
 * New Game Setup's Start: guest seats, then each picked saved player's name and colors on
 * their seat. A player deleted since they were picked stays a guest.
 */
export function startFromSetup(setup: GameSetup): void {
  const { db } = services();
  const env = rulesEnv();
  let game = createGame(env, {
    playerCount: setup.playerCount,
    startingLife: setup.startingLife,
  });
  setup.seatProfileIds.slice(0, setup.playerCount).forEach((id, index) => {
    const profile = id ? getProfile(db, id) : undefined;
    if (profile) game = applySavedProfileToSeat(game, index, profile);
  });
  begin(game);
}

/**
 * Quickstart from Pod / Play last pod: a fresh game with the pod's players in seat
 * order (empty seats skipped) and remembers it as the last pod.
 * Returns an error message to show when the pod cannot start.
 */
export function startFromPod(podId: string, startingLife?: number): string | undefined {
  const { db, kv } = services();
  const pod = getPod(db, podId);
  if (!pod) return 'That pod no longer exists.';
  const profiles = podPlayerIds(pod)
    .map((id) => getProfile(db, id))
    .filter((p) => p !== undefined);
  if (profiles.length < 2) return POD_TOO_SMALL_MESSAGE;
  const game = seatingFromProfiles(profiles, rulesEnv(), { startingLife, podId: pod.id });
  setLastPodId(kv, pod.id);
  begin(game);
  return undefined;
}

/** Resume Game: puts the saved table back exactly as it was. Returns false when there is none. */
export function resumeSavedGame(): boolean {
  const game = readSavedGame();
  if (!game) return false;
  cancelPendingSave();
  gameStore.setState({ game, lastRecorded: undefined });
  return true;
}

/**
 * Return Home: leaves the table. It stays saved, so the launch screen can offer Resume Game.
 * `discard` drops it instead (the game was just ended with "Who won?").
 */
export function leaveTable(options: { discard?: boolean } = {}): void {
  if (options.discard) clearSavedGame();
  else flushSavedGame();
  setForceConfigureNewGame(services().kv, false);
  gameStore.setState({ game: undefined });
}

// ---- Launch screen ----

export type LaunchOptions = {
  /** Shown as Resume Game. */
  savedGame?: { playerNames: string[]; startedAt: number };
  /** Shown as Play last pod. */
  lastPod?: { id: string; name: string };
};

export function launchOptions(): LaunchOptions {
  const { db, kv } = services();
  const saved = readSavedGame();
  const lastPodId = getLastPodId(kv);
  const pod = lastPodId ? getPod(db, lastPodId) : undefined;
  return {
    savedGame: saved && {
      playerNames: saved.players.map((p) => p.name),
      startedAt: saved.matchStartedAt,
    },
    lastPod: pod && { id: pod.id, name: pod.name },
  };
}

// ---- Settings that change the table ----

onSettingsChange((next, previous) => {
  if (next.autoDeath && !previous.autoDeath) {
    applyGame((g, env) => flushPendingDeathsForAutoDeathOn(g, env));
  }
});
