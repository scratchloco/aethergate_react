import type { GameState, Player } from './types';

/**
 * Knocked out: 0 or less life, or lost to commander damage or poison.
 * A seat waiting on "Did you Die?" still counts as standing.
 */
export function isEliminated(p: Player): boolean {
  if (p.deathConfirmationPending) return false;
  return p.currentLife <= 0 || p.lostToCommanderDamage || p.lostToToxicPoison;
}

/** Seats still in the game, in seat order. */
export function standingIndices(state: GameState): number[] {
  const out: number[] = [];
  state.players.forEach((p, i) => {
    if (!isEliminated(p)) out.push(i);
  });
  return out;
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

/** Started but nobody has won (2+ standing). Resetting now asks "Who won?". */
export function isMatchUnfinished(state: GameState): boolean {
  return standingIndices(state).length >= 2 && hasMatchProgress(state);
}

/** Last-standing finish place: winner 1, first knocked out = number of seats. */
export function finishPlace(state: GameState, playerIndex: number, winnerIndex: number): number {
  const n = state.players.length;
  if (n < 2 || !inRange(state, playerIndex) || !inRange(state, winnerIndex)) return 1;
  if (playerIndex === winnerIndex) return 1;
  const k = state.eliminationOrder.indexOf(state.players[playerIndex].id);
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
  const k = state.eliminationOrder.indexOf(state.players[playerIndex].id);
  if (k >= 0) return state.players.length - k;
  if (winnerIndex === undefined) return 1;
  return playerIndex === winnerIndex ? 1 : 2;
}

function inRange(state: GameState, i: number): boolean {
  return Number.isInteger(i) && i >= 0 && i < state.players.length;
}
