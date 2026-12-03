import { createEnv } from '../env';
import {
  adjustCommanderDamageDraft,
  confirmCommanderDamage,
  openCommanderDamageMode,
} from '../commanderDamage';
import { createGame } from '../game';
import { adjustToxicDraft, confirmToxic, openToxicMode } from '../poison';
import type { GameState, RulesEnv } from '../types';

/** Predictable ids ("id-1", "id-2", ...), a clock that ticks 1 s per call, and a fixed taunt. */
export function testEnv(overrides: Partial<RulesEnv> = {}): RulesEnv {
  let id = 0;
  let clock = 1_000_000;
  return createEnv({
    newId: () => `id-${++id}`,
    now: () => (clock += 1000),
    randomDeathQuip: () => 'Next time, play better',
    ...overrides,
  });
}

export function makeGame(env: RulesEnv, players = 4, life = 40): GameState {
  return createGame(env, { playerCount: players, startingLife: life });
}

/** Deals `amount` commander damage from `source` to `target` with the incoming editor. */
export function dealCommanderDamage(
  game: GameState,
  env: RulesEnv,
  source: number,
  target: number,
  amount: number,
  slot: 0 | 1 = 0,
): GameState {
  let g = openCommanderDamageMode(game, target);
  g = adjustCommanderDamageDraft(g, source, slot, amount);
  return confirmCommanderDamage(g, env);
}

export function setPoison(game: GameState, env: RulesEnv, seat: number, value: number): GameState {
  let g = openToxicMode(game, seat);
  g = adjustToxicDraft(g, seat, value - (g.toxicDrafts[seat] ?? 0));
  return confirmToxic(g, env);
}
