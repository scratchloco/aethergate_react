/**
 * Two-Headed Giant teams. Official rules only (Casper), from the Comprehensive Rules:
 * - 810.4 / 103.4a: each team has a shared life total, starting at 30.
 * - 810.9: damage, life loss and life gain happen to each player, and the result is applied
 *   to the team's life total.
 * - 810.10 / 704.6b: poison counters are shared by the team; 15 or more loses.
 * - 810.8a: a team wins and loses together. If either player loses, the team loses.
 * - 903.10a: 21 combat damage from one commander makes that player lose, so commander damage
 *   stays per player, and that loss takes the team out under 810.8a.
 *
 * Teams are neighboring seats: 0+1, 2+3 and 4+5. The table uses `twoHeadedGiantLayout`, which
 * puts each team in its own row.
 */
import type { GameState } from './types';

export const TWO_HEADED_GIANT_LIFE = 30;
/** Team poison that loses the game (CR 704.6b). */
export const TEAM_POISON_LETHAL = 15;
/** Poison that loses outside Two-Headed Giant (CR 704.5c). */
export const PLAYER_POISON_LETHAL = 10;
export const TEAM_SIZE = 2;

/** Two-Headed Giant needs an even table of 4 or 6 (two or three teams). */
export function supportsTwoHeadedGiant(playerCount: number): boolean {
  return playerCount === 4 || playerCount === 6;
}

export function isTwoHeadedGiant(state: GameState | undefined): boolean {
  return state?.twoHeadedGiant !== undefined;
}

/** Team number of a seat (only meaningful in Two-Headed Giant). */
export function teamIndexOf(seatIndex: number): number {
  return Math.floor(seatIndex / TEAM_SIZE);
}

/**
 * Who wins and loses together, in seat order: the teams in Two-Headed Giant, otherwise one
 * side per seat.
 */
export function sides(state: GameState): number[][] {
  const n = state.players.length;
  if (!isTwoHeadedGiant(state)) return state.players.map((_, i) => [i]);
  const out: number[][] = [];
  for (let i = 0; i < n; i += TEAM_SIZE) {
    out.push(Array.from({ length: Math.min(TEAM_SIZE, n - i) }, (_, k) => i + k));
  }
  return out;
}

/** The seats on the same side as `seatIndex`, itself included. */
export function sideOf(state: GameState, seatIndex: number): number[] {
  return sides(state).find((side) => side.includes(seatIndex)) ?? [seatIndex];
}

/** The other seats on `seatIndex`'s team (empty outside Two-Headed Giant). */
export function teammateIndices(state: GameState, seatIndex: number): number[] {
  return sideOf(state, seatIndex).filter((i) => i !== seatIndex);
}

/** Poison that loses the game at this table. */
export function poisonLethal(state: GameState): number {
  return isTwoHeadedGiant(state) ? TEAM_POISON_LETHAL : PLAYER_POISON_LETHAL;
}

/** "Ana & Ben" for a team, or the player's name. */
export function sideName(state: GameState, side: readonly number[]): string {
  return side
    .map((i) => state.players[i]?.name ?? '')
    .filter((n) => n.length > 0)
    .join(' & ');
}
