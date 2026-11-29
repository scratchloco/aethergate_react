import { sideOf, sides } from './teams';
import type { GameState, Player } from './types';

/**
 * Knocked out: 0 or less life, or lost to commander damage or poison (or, in Two-Headed
 * Giant, with a teammate who did). A seat waiting on "Did you Die?" still counts as standing.
 */
export function isEliminated(p: Player): boolean {
  if (p.deathConfirmationPending) return false;
  return (
    p.currentLife <= 0 || p.lostToCommanderDamage || p.lostToToxicPoison || p.lostWithTeam === true
  );
}

/** Lost in a way more life cannot undo (commander damage, poison, or a teammate's such loss). */
export function isLostForGood(p: Player): boolean {
  return p.lostToCommanderDamage || p.lostToToxicPoison || p.lostWithTeam === true;
}

/** Seats still in the game, in seat order. */
export function standingIndices(state: GameState): number[] {
  const out: number[] = [];
  state.players.forEach((p, i) => {
    if (!isEliminated(p)) out.push(i);
  });
  return out;
}

/**
 * Sides with someone still in the game: teams in Two-Headed Giant, otherwise single seats.
 * The game is over when one side is left.
 */
export function standingSides(state: GameState): number[][] {
  return sides(state).filter((side) => side.some((i) => !isEliminated(state.players[i])));
}

/** Something has happened this game: life or poison change, commander damage, or a knockout. */
export function hasMatchProgress(state: GameState): boolean {
  if (state.eliminationOrder.length > 0) return true;
  if (
    state.players.some(
      (p) => p.currentLife !== p.startingLife || p.toxicPoison > 0 || p.deathConfirmationPending,
    )
  ) {
    return true;
  }
  return Object.values(state.commanderDamage).some((byTarget) =>
    Object.values(byTarget).some((slots) => Object.values(slots).some((v) => (v ?? 0) > 0)),
  );
}

/** Started but nobody has won (2+ sides standing). Resetting now asks "Who won?". */
export function isMatchUnfinished(state: GameState): boolean {
  return standingSides(state).length >= 2 && hasMatchProgress(state);
}

/**
 * Knockout position of a seat's side: 0 for the first side knocked out, -1 if still standing.
 * A team is knocked out when its first player is (its players go out together).
 */
function sideKnockoutIndex(state: GameState, playerIndex: number): number {
  const all = sides(state);
  const order: number[] = [];
  for (const id of state.eliminationOrder) {
    const seat = state.players.findIndex((p) => p.id === id);
    if (seat < 0) continue;
    const side = all.findIndex((s) => s.includes(seat));
    if (side >= 0 && !order.includes(side)) order.push(side);
  }
  const mine = all.findIndex((s) => s.includes(playerIndex));
  return order.indexOf(mine);
}

function sameSide(state: GameState, a: number, b: number): boolean {
  return sideOf(state, a).includes(b);
}

/** Last-standing finish place: winner 1, first knocked out = number of sides (seats or teams). */
export function finishPlace(state: GameState, playerIndex: number, winnerIndex: number): number {
  const n = sides(state).length;
  if (n < 2 || !inRange(state, playerIndex) || !inRange(state, winnerIndex)) return 1;
  if (sameSide(state, playerIndex, winnerIndex)) return 1;
  const k = sideKnockoutIndex(state, playerIndex);
  if (k < 0) return n;
  return n - k;
}

/**
 * Finish place when the table ends a game early. Knocked-out players keep their order.
 * Standing players: a draw (`winnerIndex` undefined) ties everyone at 1; otherwise the
 * chosen winner is 1 and the rest standing are 2.
 */
export function earlyEndFinishPlace(
  state: GameState,
  playerIndex: number,
  winnerIndex?: number,
): number {
  if (!inRange(state, playerIndex)) return 1;
  if (standingSides(state).every((side) => !side.includes(playerIndex))) {
    const k = sideKnockoutIndex(state, playerIndex);
    if (k >= 0) return sides(state).length - k;
  }
  if (winnerIndex === undefined) return 1;
  return sameSide(state, playerIndex, winnerIndex) ? 1 : 2;
}

function inRange(state: GameState, i: number): boolean {
  return Number.isInteger(i) && i >= 0 && i < state.players.length;
}
