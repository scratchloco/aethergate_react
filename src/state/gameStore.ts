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
  FALLBACK_DEATH_QUIP,
  FALLBACK_GO_LAST_QUIP,
  FALLBACK_PACE_QUIP,
  FALLBACK_VICTORY_QUIP,
  flushPendingDeathsForAutoDeathOn,
  hasMatchProgress,
  isResumable,
  launchLogoLines,
  noteLifeChanges,
  pickQuip,
  restoreLifeLog,
  restoreGame,
  seatingFromProfiles,
  serializeGame,
  type EarlyEndChoice,
  type GameState,
  type LifeLogEntry,
  type QuipPoolKind,
  type StoredQuip,
  type RecordedMatch,
  resultKindOf,
  type RulesEnv,
  usableQuips,
} from '../rules';
import { trackGameChange, type GameChangeHint } from '../services/gameTelemetry';
import {
  gameSetupApplied,
  matchCompleted,
  matchStarted,
  profileLinkedToSeat,
  sessionLaunchAction,
} from '../services/telemetry';
import { KEYS } from '../storage/keys';
import { readJson, writeJson } from '../storage/kv';
import { recordEarlyEnd, syncMatchRecord } from '../storage/matches';
import { getPod, podPlayerIds } from '../storage/pods';
import { getProfile } from '../storage/profiles';
import { getLastPodId, setForceConfigureNewGame, setLastPodId } from '../storage/sessionPrefs';
import { services } from './services';
import { NSFW_QUIPS_SUPPORTED, quipsStore } from './quipsStore';
import { onSettingsChange, settingsStore } from './settingsStore';

/** Wait this long after the last change before writing the table (blueprint: 500 ms). */
export const SAVE_DEBOUNCE_MS = 500;

export const POD_TOO_SMALL_MESSAGE = 'That pod needs at least two people with seats assigned.';

type GameStore = {
  game?: GameState;
  /** The last game this table saved to history (for the victory screen and analytics). */
  lastRecorded?: RecordedMatch;
  /** Recent life changes in this game, oldest first (Menu > Life log). */
  lifeLog: LifeLogEntry[];
};

export const gameStore = createStore<GameStore>()(() => ({ lifeLog: [] }));

export function useLifeLog(): LifeLogEntry[] {
  return useStore(gameStore, (s) => s.lifeLog);
}

export function useGame<T>(select: (game: GameState | undefined) => T): T {
  return useStore(gameStore, (s) => select(s.game));
}

/** Whether NSFW lines may be picked (never while NSFW support is off). */
function allowNSFW(): boolean {
  return NSFW_QUIPS_SUPPORTED && settingsStore.getState().settings.allowNSFWQuips;
}

/** A random line from one of the player's quip lists. */
function randomQuip(kind: QuipPoolKind, fallback: string): string {
  return pickQuip(usableQuips(kind, quipsStore.getState().pools[kind]), allowNSFW(), fallback);
}

/** The rules' view of the outside world: current settings, clock and ids. */
export function rulesEnv(): RulesEnv {
  const { now, newId } = services();
  const { autoDeath } = settingsStore.getState().settings;
  return createEnv({
    autoDeath,
    now,
    newId,
    randomDeathQuip: () => randomQuip('defeat', FALLBACK_DEATH_QUIP),
  });
}

/** A line for the victory screen. */
export function randomVictoryQuip(): string {
  return randomQuip('victory', FALLBACK_VICTORY_QUIP);
}

/** A line for the pace nudge. */
export function randomPaceQuip(): string {
  return randomQuip('pace', FALLBACK_PACE_QUIP);
}

/** A line for a seat that has to go last in the go-first roulette. */
export function randomGoLastQuip(): string {
  return randomQuip('startingPlayer', FALLBACK_GO_LAST_QUIP);
}

/** The launch logo's hidden lines, in the player's order (only lines that are on). */
export function launchLogoSecretLines(
  pool: readonly StoredQuip[] = quipsStore.getState().pools.launchLogo,
): string[] {
  return launchLogoLines(usableQuips('launchLogo', pool), allowNSFW());
}

// ---- Saving the table in progress ----

let saveTimer: ReturnType<typeof setTimeout> | undefined;

/** Worth offering as Resume Game: two or more still standing and something has happened. */
export function isWorthResuming(game: GameState): boolean {
  return isResumable(game) && hasMatchProgress(game);
}

function writeSavedGame(game: GameState | undefined): void {
  const { kv } = services();
  if (game && isWorthResuming(game)) {
    kv.setString(KEYS.gameInProgress, serializeGame(game));
    writeJson(kv, KEYS.gameLifeLog, {
      sessionId: game.sessionId,
      entries: gameStore.getState().lifeLog,
    });
  } else {
    kv.remove(KEYS.gameInProgress);
    kv.remove(KEYS.gameLifeLog);
  }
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
  services().kv.remove(KEYS.gameLifeLog);
}

// ---- Changing the table ----

/** Analytics for a game that was just saved to history (Swift `MatchRecording`). */
function trackRecorded(game: GameState, recorded: RecordedMatch): void {
  matchCompleted(game, recorded.winnerSeatIndex, resultKindOf(recorded), recorded.endedAt);
}

function setGame(next: GameState, previous: GameState | undefined, hint?: GameChangeHint): void {
  let lastRecorded = gameStore.getState().lastRecorded;
  let newlyRecorded: RecordedMatch | undefined;
  if (previous && next.matchLifecycleTick !== previous.matchLifecycleTick) {
    const { db, now, newId } = services();
    const outcome = syncMatchRecord(db, next, { now, newId });
    if (outcome.recorded) lastRecorded = newlyRecorded = outcome.recorded;
    if (outcome.retracted && lastRecorded?.id === outcome.retracted.id) lastRecorded = undefined;
  }
  const lifeLog = previous
    ? noteLifeChanges(gameStore.getState().lifeLog, previous, next, services())
    : [];
  gameStore.setState({ game: next, lastRecorded, lifeLog });
  scheduleSave();
  if (previous) trackGameChange(previous, next, hint);
  if (newlyRecorded) trackRecorded(next, newlyRecorded);
}

export type ApplyOptions = GameChangeHint & {
  /** Runs after the change is on the table, with the table before and after (analytics). */
  after?: (previous: GameState, next: GameState) => void;
};

/** Runs one rule on the table, e.g. `applyGame((g, env) => adjustLife(g, 0, -1, env))`. */
export function applyGame(
  change: (game: GameState, env: RulesEnv) => GameState,
  options: ApplyOptions = {},
): void {
  const previous = gameStore.getState().game;
  if (!previous) return;
  const next = change(previous, rulesEnv());
  if (next === previous) return;
  const { after, ...hint } = options;
  setGame(next, previous, hint);
  after?.(previous, next);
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
  if (recorded) {
    gameStore.setState({ lastRecorded: recorded });
    trackRecorded(game, recorded);
  }
  return recorded;
}

// ---- Starting and leaving ----

function begin(game: GameState): void {
  clearSavedGame();
  gameStore.setState({ game, lastRecorded: undefined, lifeLog: [] });
}

/** New Game: guest seats. */
export function startNewGame(options: { playerCount?: number; startingLife?: number } = {}): void {
  begin(createGame(rulesEnv(), options));
}

/** Where a new game was started from: the launch screen, or the table's Menu > New Game. */
export type StartOrigin = 'launch' | 'table';

/** Starts an already-built table (New Game Setup with players and commanders picked). */
export function startPreparedGame(game: GameState): void {
  begin(game);
}

/** What New Game Setup collected. A seat without a profile id plays as a guest. */
export type GameSetup = {
  playerCount: number;
  startingLife: number;
  seatProfileIds: (string | undefined)[];
  /** Two-Headed Giant (4 or 6 players): neighbors pair into teams at 30 shared life. */
  twoHeadedGiant?: boolean;
};

/**
 * New Game Setup's Start: guest seats, then each picked saved player's name and colors on
 * their seat. A player deleted since they were picked stays a guest.
 */
export function startFromSetup(setup: GameSetup, origin: StartOrigin = 'launch'): void {
  const { db } = services();
  const env = rulesEnv();
  let game = createGame(env, {
    playerCount: setup.playerCount,
    startingLife: setup.startingLife,
    twoHeadedGiant: setup.twoHeadedGiant,
  });
  const linkedSeats: number[] = [];
  setup.seatProfileIds.slice(0, setup.playerCount).forEach((id, index) => {
    const profile = id ? getProfile(db, id) : undefined;
    if (profile) {
      game = applySavedProfileToSeat(game, index, profile);
      linkedSeats.push(index);
    }
  });
  begin(game);
  for (const index of linkedSeats) profileLinkedToSeat(index, game, 'launch_configure');
  if (origin === 'table') {
    matchStarted(game, 'game_setup');
    gameSetupApplied(game, 'game_setup_view');
  } else {
    sessionLaunchAction('new_game', game, setup.startingLife);
    matchStarted(game, 'launch_new_game');
  }
}

/**
 * Quickstart from Pod (in New Game Setup): a fresh game with the pod's players in seat
 * order (empty seats skipped) and remembers it as the last pod.
 * Returns an error message to show when the pod cannot start.
 */
export function startFromPod(
  podId: string,
  startingLife?: number,
  origin: StartOrigin = 'launch',
): string | undefined {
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
  if (origin === 'launch') {
    sessionLaunchAction('play_from_pod', game, game.players[0]?.startingLife);
  }
  matchStarted(game, 'launch_pod');
  return undefined;
}

/** Resume Game: puts the saved table back exactly as it was. Returns false when there is none. */
export function resumeSavedGame(): boolean {
  const game = readSavedGame();
  if (!game) return false;
  cancelPendingSave();
  const lifeLog = restoreLifeLog(readJson(services().kv, KEYS.gameLifeLog), game.sessionId);
  gameStore.setState({ game, lastRecorded: undefined, lifeLog });
  sessionLaunchAction('resume_pod', game, game.players[0]?.startingLife);
  matchStarted(game, 'launch_resume');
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
  gameStore.setState({ game: undefined, lifeLog: [] });
}

// ---- Launch screen ----

export type LaunchOptions = {
  /** Shown as Resume Game. */
  savedGame?: { playerNames: string[]; startedAt: number };
  /** The last pod played. Not shown since Play last pod left the launch screen (step 13). */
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
