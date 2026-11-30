/** The table store: saving the game in progress, Resume Game, Play last pod, recording. */
import { adjustLife, resetToStartingLife, revive, voiceText, type GameState } from '../../rules';
import { KEYS } from '../../storage/keys';
import { createMemoryKv } from '../../storage/kv';
import { countMatches } from '../../storage/matches';
import { savePod } from '../../storage/pods';
import { ensureCorePlayer, getProfile, saveProfile } from '../../storage/profiles';
import {
  getForceConfigureNewGame,
  getLastPodId,
  setForceConfigureNewGame,
} from '../../storage/sessionPrefs';
import { testDb } from '../../storage/__testUtils__/testDb';
import type { AppDb } from '../../storage/db';
import {
  applyGame,
  clearSavedGame,
  flushSavedGame,
  gameStore,
  launchOptions,
  leaveTable,
  recordEarlyEndForCurrentGame,
  resumeSavedGame,
  SAVE_DEBOUNCE_MS,
  startFromPod,
  startFromSetup,
  startNewGame,
} from '../gameStore';
import { linkSeatToPlayer, podSeatCaption, savePodAndRemember, savedPods } from '../people';
import { configureServices } from '../services';
import { settingsStore } from '../settingsStore';

let db: AppDb;
let kv: ReturnType<typeof createMemoryKv>;

function game(): GameState {
  const g = gameStore.getState().game;
  if (!g) throw new Error('no game');
  return g;
}

function knockOut(seat: number): void {
  applyGame((g, env) => adjustLife(g, seat, -g.players[seat].currentLife, env));
}

beforeEach(() => {
  jest.useFakeTimers();
  db = testDb().db;
  kv = createMemoryKv();
  let id = 0;
  configureServices({ db, kv, newId: () => `id-${++id}`, now: () => 1_000_000 + id * 1000 });
  settingsStore.getState().load();
  gameStore.setState({ game: undefined, lastRecorded: undefined });
});

afterEach(() => {
  clearSavedGame();
  jest.useRealTimers();
});

describe('saving the game in progress', () => {
  it('saves half a second after the last change, not on every tap', () => {
    startNewGame({ playerCount: 4 });
    applyGame((g, env) => adjustLife(g, 0, -1, env));
    jest.advanceTimersByTime(SAVE_DEBOUNCE_MS - 100);
    applyGame((g, env) => adjustLife(g, 0, -1, env));
    jest.advanceTimersByTime(SAVE_DEBOUNCE_MS - 100);
    expect(kv.getString(KEYS.gameInProgress)).toBeUndefined();
    jest.advanceTimersByTime(100);
    expect(kv.getString(KEYS.gameInProgress)).toBeDefined();
  });

  it('saves right away when the app goes to the background', () => {
    startNewGame();
    applyGame((g, env) => adjustLife(g, 1, -3, env));
    flushSavedGame();
    expect(kv.getString(KEYS.gameInProgress)).toBeDefined();
  });

  it('Resume Game puts the exact table back', () => {
    startNewGame({ playerCount: 3, startingLife: 30 });
    applyGame((g, env) => adjustLife(g, 2, -7, env));
    knockOut(1);
    jest.runAllTimers();
    const before = game();

    leaveTable();
    expect(gameStore.getState().game).toBeUndefined();
    expect(launchOptions().savedGame?.playerNames).toEqual(['Player 1', 'Player 2', 'Player 3']);

    // The app is closed and opened again: only storage remains.
    gameStore.setState({ game: undefined });
    expect(resumeSavedGame()).toBe(true);
    expect(game()).toEqual(before);
  });

  it('offers nothing to resume for a table where nothing happened', () => {
    startNewGame();
    jest.runAllTimers();
    expect(launchOptions().savedGame).toBeUndefined();
    expect(resumeSavedGame()).toBe(false);
  });

  it('clears the saved table once the game is won and saved to history', () => {
    startNewGame({ playerCount: 2 });
    applyGame((g, env) => adjustLife(g, 0, -1, env));
    jest.runAllTimers();
    expect(kv.getString(KEYS.gameInProgress)).toBeDefined();
    knockOut(1);
    jest.runAllTimers();
    expect(countMatches(db)).toBe(1);
    expect(gameStore.getState().lastRecorded?.winnerSeatIndex).toBe(0);
    expect(kv.getString(KEYS.gameInProgress)).toBeUndefined();
  });

  it('clears it after a reset, and starting a new game replaces it', () => {
    startNewGame();
    applyGame((g, env) => adjustLife(g, 0, -1, env));
    jest.runAllTimers();
    applyGame((g, env) => resetToStartingLife(g, env));
    jest.runAllTimers();
    expect(kv.getString(KEYS.gameInProgress)).toBeUndefined();

    applyGame((g, env) => adjustLife(g, 0, -1, env));
    jest.runAllTimers();
    startNewGame();
    expect(kv.getString(KEYS.gameInProgress)).toBeUndefined();
  });

  it('ignores a damaged saved table', () => {
    kv.setString(KEYS.gameInProgress, '{"version":1,"game":{"players":"nope"}}');
    expect(launchOptions().savedGame).toBeUndefined();
    expect(resumeSavedGame()).toBe(false);
  });

  it('Return Home clears the old "open setup" flag', () => {
    setForceConfigureNewGame(kv, true, 5);
    startNewGame();
    leaveTable();
    expect(getForceConfigureNewGame(kv).enabled).toBe(false);
  });
});

describe('history and stats from the table', () => {
  it('saves a won game with career numbers, and takes it back if revived', () => {
    const me = ensureCorePlayer(db);
    const sam = saveProfile(db, { displayName: 'Sam' })!;
    const pod = savePod(db, { name: 'Pod', seatProfileIds: [me.id, sam.id] });
    startFromPod(pod.id);
    knockOut(1);
    expect(getProfile(db, me.id)?.career.wins).toBe(1);
    expect(getProfile(db, sam.id)?.career.losses).toBe(1);
    expect(gameStore.getState().lastRecorded?.podGroupId).toBe(pod.id);

    const samId = game().players[1].id;
    applyGame((g, env) => revive(g, samId, env));
    expect(countMatches(db)).toBe(0);
    expect(getProfile(db, me.id)?.career.wins).toBe(0);
    expect(gameStore.getState().lastRecorded).toBeUndefined();
  });

  it('"Who won?" saves an early end with the picked winner', () => {
    startNewGame({ playerCount: 3 });
    applyGame((g, env) => adjustLife(g, 2, -4, env));
    const rec = recordEarlyEndForCurrentGame({ kind: 'winner', seatIndex: 2 });
    expect(rec?.resultKind).toBe('chosenWinner');
    expect(countMatches(db)).toBe(1);
  });
});

describe('Play last pod', () => {
  it('starts a fresh game with the pod players in seat order and remembers the pod', () => {
    const me = ensureCorePlayer(db);
    const red = { r: 1, g: 0, b: 0 };
    const sam = saveProfile(db, { displayName: 'Sam', seatStroke: red })!;
    const pod = savePod(db, { name: 'Tuesday pod', seatProfileIds: [sam.id, undefined, me.id] });

    expect(startFromPod(pod.id)).toBeUndefined();
    expect(game().players.map((p) => p.name)).toEqual(['Sam', 'Me']);
    expect(game().players[0].seatStroke).toEqual(red);
    expect(game().activePodGroupId).toBe(pod.id);
    expect(getLastPodId(kv)).toBe(pod.id);
    expect(launchOptions().lastPod).toEqual({ id: pod.id, name: 'Tuesday pod' });
  });

  it('refuses a pod with fewer than two players', () => {
    const me = ensureCorePlayer(db);
    const pod = savePod(db, { name: 'Solo', seatProfileIds: [me.id, undefined] });
    expect(startFromPod(pod.id)).toBe(voiceText('spicy').podTooSmall);
    expect(gameStore.getState().game).toBeUndefined();
    settingsStore.getState().update({ cleanVoice: true });
    expect(startFromPod(pod.id)).toBe('That pod needs at least two people with seats assigned.');
    settingsStore.getState().update({ cleanVoice: false });
  });

  it('shows no last pod once that pod is deleted', () => {
    expect(launchOptions().lastPod).toBeUndefined();
    kv.setString(KEYS.lastPodGroupId, '"gone"');
    expect(launchOptions().lastPod).toBeUndefined();
  });
});

describe('settings that change the table', () => {
  it('turning Auto-death on settles a pending "Did you Die?"', () => {
    settingsStore.getState().update({ autoDeath: false });
    startNewGame({ playerCount: 3 });
    knockOut(0);
    expect(game().players[0].deathConfirmationPending).toBe(true);
    settingsStore.getState().update({ autoDeath: true });
    expect(game().players[0].deathConfirmationPending).toBe(false);
    expect(game().eliminationOrder).toContain(game().players[0].id);
  });

  it('every setting change is saved straight away', () => {
    settingsStore.getState().update({ shakeDiceSides: 20 });
    expect(kv.getString(KEYS.shakeDiceSides)).toBe('20');
  });
});

describe('New Game Setup', () => {
  it('starts guest seats with the chosen count and life', () => {
    startFromSetup({ playerCount: 3, startingLife: 25, seatProfileIds: [] });
    expect(game().players.map((p) => p.name)).toEqual(['Player 1', 'Player 2', 'Player 3']);
    expect(game().players.every((p) => p.currentLife === 25 && p.startingLife === 25)).toBe(true);
    expect(game().players.every((p) => p.linkedProfileId === undefined)).toBe(true);
  });

  it('puts saved players on their seats with their colors, others stay guests', () => {
    const red = { r: 1, g: 0, b: 0 };
    const ann = saveProfile(db, { displayName: 'Ann', seatStroke: red })!;
    const bo = saveProfile(db, { displayName: 'Bo' })!;
    startFromSetup({
      playerCount: 4,
      startingLife: 40,
      seatProfileIds: [undefined, ann.id, undefined, bo.id],
    });
    const names = game().players.map((p) => p.name);
    expect(names).toEqual(['Player 1', 'Ann', 'Player 3', 'Bo']);
    expect(game().players[1].linkedProfileId).toBe(ann.id);
    expect(game().players[1].seatStroke).toEqual(red);
    expect(game().activePodGroupId).toBeUndefined();
  });

  it('leaves a seat as a guest when its player was deleted', () => {
    startFromSetup({ playerCount: 2, startingLife: 40, seatProfileIds: ['gone', undefined] });
    expect(game().players[0].name).toBe('Player 1');
  });

  it('replaces a saved game in progress', () => {
    startNewGame({ playerCount: 4 });
    applyGame((g, env) => adjustLife(g, 0, -5, env));
    flushSavedGame();
    startFromSetup({ playerCount: 2, startingLife: 20, seatProfileIds: [] });
    expect(kv.getString(KEYS.gameInProgress)).toBeUndefined();
  });
});

describe('pods and players from the launch flow', () => {
  it('a saved pod becomes the last pod and counts only filled seats', () => {
    const me = ensureCorePlayer(db);
    const bo = saveProfile(db, { displayName: 'Bo' })!;
    const pod = savePodAndRemember({ name: '  ', seatProfileIds: [me.id, undefined, bo.id] });
    expect(pod.name).toBe('Tuesday pod');
    expect(getLastPodId(kv)).toBe(pod.id);
    expect(podSeatCaption(pod)).toBe('2 seats');
    expect(savedPods()).toHaveLength(1);
    expect(launchOptions().lastPod).toEqual({ id: pod.id, name: 'Tuesday pod' });
  });

  it('linking a seat to a saved player uses their name and colors', () => {
    const blue = { r: 0, g: 0, b: 1 };
    const cy = saveProfile(db, { displayName: 'Cy', seatStroke: blue })!;
    startNewGame({ playerCount: 3 });
    expect(linkSeatToPlayer(2, cy.id)).toBe(true);
    expect(game().players[2].name).toBe('Cy');
    expect(game().players[2].linkedProfileId).toBe(cy.id);
    expect(game().players[2].seatStroke).toEqual(blue);
    expect(linkSeatToPlayer(0, 'missing')).toBe(false);
    expect(game().players[0].name).toBe('Player 1');
  });
});
