/** Step 9: life log through the table store, editable quips, player and pod management. */
import { adjustLife, builtInQuips, resetToStartingLife, upsertQuip } from '../../rules';
import { KEYS } from '../../storage/keys';
import { createMemoryKv } from '../../storage/kv';
import { savePod } from '../../storage/pods';
import { ensureCorePlayer, saveProfile } from '../../storage/profiles';
import { getLastPodId, setLastPodId } from '../../storage/sessionPrefs';
import { testDb } from '../../storage/__testUtils__/testDb';
import type { AppDb } from '../../storage/db';
import {
  applyGame,
  clearSavedGame,
  flushSavedGame,
  gameStore,
  launchLogoSecretLines,
  randomPaceQuip,
  randomVictoryQuip,
  resumeSavedGame,
  startNewGame,
} from '../gameStore';
import { deletePlayer, deletePodAndForget, savedPlayer, savePlayer } from '../people';
import { NSFW_QUIPS_SUPPORTED, quipsStore } from '../quipsStore';
import { configureServices } from '../services';
import { settingsStore } from '../settingsStore';

let db: AppDb;
let kv: ReturnType<typeof createMemoryKv>;
let clock = 0;

beforeEach(() => {
  jest.useFakeTimers();
  db = testDb().db;
  kv = createMemoryKv();
  let id = 0;
  clock = 1_000_000;
  configureServices({ db, kv, newId: () => `id-${++id}`, now: () => (clock += 100) });
  settingsStore.getState().load();
  quipsStore.getState().load();
  gameStore.setState({ game: undefined, lastRecorded: undefined, lifeLog: [] });
});

afterEach(() => {
  clearSavedGame();
  jest.useRealTimers();
});

const log = () => gameStore.getState().lifeLog;

describe('life log at the table', () => {
  it('logs life changes, and a new game starts an empty log', () => {
    startNewGame({ playerCount: 4, startingLife: 40 });
    for (let i = 0; i < 5; i++) applyGame((g, env) => adjustLife(g, 0, -1, env));
    expect(log()).toHaveLength(1);
    expect(log()[0]).toMatchObject({ name: 'Player 1', from: 40, to: 35 });
    startNewGame();
    expect(log()).toEqual([]);
  });

  it('a rematch clears the log', () => {
    startNewGame();
    applyGame((g, env) => adjustLife(g, 1, -4, env));
    applyGame((g, env) => resetToStartingLife(g, env));
    expect(log()).toEqual([]);
  });

  it('comes back with Resume Game', () => {
    startNewGame();
    applyGame((g, env) => adjustLife(g, 2, -6, env));
    flushSavedGame();
    const saved = log();
    gameStore.setState({ game: undefined, lifeLog: [] });
    expect(resumeSavedGame()).toBe(true);
    expect(log()).toEqual(saved);
  });

  it('is removed with the saved table', () => {
    startNewGame();
    applyGame((g, env) => adjustLife(g, 2, -6, env));
    flushSavedGame();
    expect(kv.getString(KEYS.gameLifeLog)).toBeDefined();
    clearSavedGame();
    expect(kv.getString(KEYS.gameLifeLog)).toBeUndefined();
  });
});

describe('editable quips', () => {
  it('NSFW support is off for now', () => {
    expect(NSFW_QUIPS_SUPPORTED).toBe(false);
  });

  it('the table picks custom lines, saved under the Swift key', () => {
    quipsStore
      .getState()
      .setPool('pace', [
        ...builtInQuips('pace'),
        { id: 'mine', text: 'Hurry up', isNSFW: false, isEnabled: true },
      ]);
    // Custom lines come after the shipped ones, so the top of the range picks it.
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.99999);
    expect(randomPaceQuip()).toBe('Hurry up');
    random.mockRestore();
    expect(kv.getString(KEYS.paceNudgeQuips)).toContain('Hurry up');
    quipsStore.getState().load();
    expect(quipsStore.getState().pools.pace.some((l) => l.text === 'Hurry up')).toBe(true);
  });

  it('never picks NSFW lines, even if an old setting allowed them', () => {
    settingsStore.getState().update({ allowNSFWQuips: true });
    quipsStore.getState().setPool('pace', builtInQuips('pace'));
    const safeTexts = builtInQuips('pace')
      .filter((l) => !l.isNSFW)
      .map((l) => l.text);
    for (const r of [0, 0.3, 0.6, 0.99999]) {
      const random = jest.spyOn(Math, 'random').mockReturnValue(r);
      expect(safeTexts).toContain(randomPaceQuip());
      random.mockRestore();
    }
  });

  it('Clean voice is off by default, saved, and switches the quips the table picks', () => {
    expect(settingsStore.getState().settings.cleanVoice).toBe(false);
    quipsStore.getState().setPool('victory', builtInQuips('victory'));
    const textsIn = (voice: 'clean' | 'spicy') =>
      builtInQuips('victory')
        .filter((l) => l.voice === voice)
        .map((l) => l.text);
    const picks = () =>
      [0, 0.3, 0.6, 0.99999].map((r) => {
        const random = jest.spyOn(Math, 'random').mockReturnValue(r);
        const quip = randomVictoryQuip();
        random.mockRestore();
        return quip;
      });
    for (const q of picks()) expect(textsIn('spicy')).toContain(q);
    settingsStore.getState().update({ cleanVoice: true });
    expect(kv.getString(KEYS.cleanVoice)).toBe('true');
    for (const q of picks()) expect(textsIn('clean')).toContain(q);
    settingsStore.getState().load();
    expect(settingsStore.getState().settings.cleanVoice).toBe(true);
  });

  it('the launch logo follows the secret editor order and on/off', () => {
    const [a, b] = builtInQuips('launchLogo');
    quipsStore.getState().setPool('launchLogo', upsertQuip([b, a], { ...a, isEnabled: false }));
    expect(launchLogoSecretLines()).toEqual([b.text]);
    quipsStore.getState().reset('launchLogo');
    expect(launchLogoSecretLines()).toEqual([a.text, b.text]);
  });
});

describe('Pod People', () => {
  it('the player editor saves everything but career numbers, and Me cannot be deleted', () => {
    const me = ensureCorePlayer(db);
    const ana = savePlayer({ displayName: 'Ana' })!;
    expect(ana).not.toHaveProperty('deckLinks');
    expect(deletePlayer(me.id)).toBe(false);
    expect(deletePlayer(ana.id)).toBe(true);
    expect(savedPlayer(ana.id)).toBeUndefined();
  });

  it('making another player "me" moves the core flag', () => {
    const me = ensureCorePlayer(db);
    const bo = saveProfile(db, { displayName: 'Bo' })!;
    savePlayer({ id: bo.id, displayName: 'Bo', isCore: true });
    expect(savedPlayer(bo.id)?.isCore).toBe(true);
    expect(savedPlayer(me.id)?.isCore).toBe(false);
  });

  it('deleting the last pod forgets it', () => {
    const pod = savePod(db, { name: 'Tuesday', seatProfileIds: [undefined, undefined] });
    setLastPodId(kv, pod.id);
    deletePodAndForget(pod.id);
    expect(getLastPodId(kv)).toBeUndefined();
  });
});
