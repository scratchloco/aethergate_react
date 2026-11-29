import { adjustLife, createEnv, createGame, resetToStartingLife } from '..';
import {
  LIFE_LOG_LIMIT,
  LIFE_LOG_MERGE_MS,
  lifeLogChange,
  noteLifeChanges,
  restoreLifeLog,
  type LifeLogEntry,
} from '../lifeLog';
import type { GameState } from '../types';

let clock = 0;
let ids = 0;
const env = createEnv({ now: () => clock, newId: () => `id-${++ids}` });
const logEnv = { now: () => clock, newId: () => `log-${++ids}` };

/** Applies a life change and folds it into the log, like the game store does. */
function step(
  state: { game: GameState; log: LifeLogEntry[] },
  seat: number,
  delta: number,
  afterMs = 100,
) {
  clock += afterMs;
  const next = adjustLife(state.game, seat, delta, env);
  return { game: next, log: noteLifeChanges(state.log, state.game, next, logEnv) };
}

function fresh() {
  clock = 1_000_000;
  return { game: createGame(env, { playerCount: 4, startingLife: 40 }), log: [] as LifeLogEntry[] };
}

describe('life log', () => {
  it('folds quick taps on one seat into one line', () => {
    let s = fresh();
    for (let i = 0; i < 5; i++) s = step(s, 0, -1);
    expect(s.log).toHaveLength(1);
    expect(s.log[0]).toMatchObject({ from: 40, to: 35, name: s.game.players[0].name });
    expect(lifeLogChange(s.log[0])).toBe('40 → 35 (-5)');
  });

  it('starts a new line after a pause or for another seat', () => {
    let s = fresh();
    s = step(s, 0, -3);
    s = step(s, 1, -2);
    s = step(s, 1, 4, LIFE_LOG_MERGE_MS + 1);
    expect(s.log.map(lifeLogChange)).toEqual(['40 → 37 (-3)', '40 → 38 (-2)', '38 → 42 (+4)']);
  });

  it('drops a line whose changes cancel out (an accidental bump fixed right away)', () => {
    let s = fresh();
    s = step(s, 2, -1);
    s = step(s, 2, 1);
    expect(s.log).toEqual([]);
  });

  it('keeps only the newest lines', () => {
    let s = fresh();
    for (let i = 0; i < LIFE_LOG_LIMIT + 5; i++) s = step(s, i % 2, -1, LIFE_LOG_MERGE_MS);
    expect(s.log).toHaveLength(LIFE_LOG_LIMIT);
  });

  it('starts empty after a rematch, without logging the reset', () => {
    let s = fresh();
    s = step(s, 0, -10);
    const next = resetToStartingLife(s.game, env);
    expect(noteLifeChanges(s.log, s.game, next, logEnv)).toEqual([]);
  });

  it('restores only the log saved for the same game', () => {
    let s = fresh();
    s = step(s, 0, -2);
    const saved = JSON.parse(JSON.stringify({ sessionId: s.game.sessionId, entries: s.log }));
    expect(restoreLifeLog(saved, s.game.sessionId)).toEqual(s.log);
    expect(restoreLifeLog(saved, 'another-game')).toEqual([]);
    expect(
      restoreLifeLog({ sessionId: s.game.sessionId, entries: [{ id: 1 }] }, s.game.sessionId),
    ).toEqual([]);
  });
});
