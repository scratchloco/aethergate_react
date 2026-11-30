/**
 * Go-first roulette: the order the highlight runs around the table and how each spin slows
 * down. Ported from `StartingPlayerRouletteCoordinator.swift`. Ceremonial only: it never
 * changes the game.
 */
import type { TableLayout } from './layout';

/** First step of a spin (ms). */
export const ROULETTE_FIRST_STEP_MS = 70;
/** Each step waits this many times longer than the one before... */
export const ROULETTE_SLOWDOWN = 1.14;
/** ...up to this long (ms). */
export const ROULETTE_MAX_STEP_MS = 400;
/** Full laps before the highlight may land. */
export const ROULETTE_MIN_LAPS = 2;
/** Time between quip words (same as the death quip). */
export const ROULETTE_WORD_STEP_MS = 92;
/** The full quip stays this long before the next round. */
export const ROULETTE_QUIP_HOLD_MS = 1000;
/** Pause between rounds. */
export const ROULETTE_ROUND_GAP_MS = 350;
/** Reduce Motion or a skip: the quip shows at once and stays this long. */
export const ROULETTE_QUICK_HOLD_MS = 600;

/**
 * Seats in a ring: the far-side row left to right, then the near rows right to left.
 * Column layouts: each column's top seat left to right, then the rest right to left, bottom up.
 */
export function rouletteSeatOrder(layout: TableLayout): number[] {
  if (layout.columns) {
    const top = layout.rows.map((c) => c.cells[0]?.playerIndex).filter((i) => i !== undefined);
    const rest = [...layout.rows].reverse().flatMap((c) =>
      c.cells
        .slice(1)
        .map((cell) => cell.playerIndex)
        .reverse(),
    );
    return [...top, ...rest];
  }
  const top: number[] = [];
  const rest: number[] = [];
  for (const row of layout.rows) {
    const indices = row.cells.map((c) => c.playerIndex);
    (row.isTopRow ? top : rest).push(...indices);
  }
  return [...top, ...rest.reverse()];
}

/** The ring limited to seats still in the draw. */
export function rouletteRing(layout: TableLayout, remaining: ReadonlySet<number>): number[] {
  return rouletteSeatOrder(layout).filter((i) => remaining.has(i));
}

export type SpinStep = {
  seatIndex: number;
  /** Wait after showing this seat (ms). */
  waitMs: number;
};

/**
 * The highlight's path for one round: starts after `startRingIndex`, runs at least two full
 * laps and lands on `loserSeatIndex`. The last step has no wait.
 */
export function spinPlan(
  ring: number[],
  startRingIndex: number,
  loserSeatIndex: number,
): SpinStep[] {
  const count = ring.length;
  const loserRingIndex = ring.indexOf(loserSeatIndex);
  if (count === 0 || loserRingIndex < 0) return [];
  let steps = (loserRingIndex - startRingIndex + count) % count;
  if (steps === 0) steps = count;
  steps += ROULETTE_MIN_LAPS * count;

  const plan: SpinStep[] = [];
  let delay = ROULETTE_FIRST_STEP_MS;
  for (let step = 1; step <= steps; step++) {
    const last = step === steps;
    plan.push({
      seatIndex: ring[(startRingIndex + step) % count],
      waitMs: last ? 0 : Math.round(delay),
    });
    if (!last) delay = Math.min(ROULETTE_MAX_STEP_MS, delay * ROULETTE_SLOWDOWN);
  }
  return plan;
}
