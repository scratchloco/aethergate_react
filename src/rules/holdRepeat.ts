/**
 * What happens while a finger stays on a seat's + or - half. Ported from `SeatTapHalfViews.swift`.
 * Times are in seconds.
 */
export type HoldRepeatMode = { kind: 'speedCount' } | { kind: 'fixedStep'; step: number };

/** Hold this long before repeating starts. */
export const HOLD_REPEAT_DELAY = 0.45;
/** Wait between the first two speed-count ticks. */
export const SPEED_COUNT_FIRST_INTERVAL = 0.3;
/** Each speed-count wait is this fraction of the previous one. */
export const SPEED_COUNT_ACCELERATION = 0.85;
/** Fastest speed-count wait (25 counts per second). */
export const SPEED_COUNT_FASTEST_INTERVAL = 0.04;
/** Wait between fixed-step jumps. */
export const FIXED_STEP_INTERVAL = 0.5;
/** Step sizes offered in settings. */
export const FIXED_STEP_OPTIONS = [5, 10, 15, 20] as const;

/** Amount applied on each tick (before the + or - direction). */
export function amountPerTick(mode: HoldRepeatMode): number {
  return mode.kind === 'speedCount' ? 1 : Math.max(1, mode.step);
}

/** Seconds to wait after tick number `tick` (0 = the tick fired when the hold was recognized). */
export function intervalAfterTick(mode: HoldRepeatMode, tick: number): number {
  if (mode.kind === 'fixedStep') return FIXED_STEP_INTERVAL;
  const scaled = SPEED_COUNT_FIRST_INTERVAL * Math.pow(SPEED_COUNT_ACCELERATION, Math.max(0, tick));
  return Math.max(SPEED_COUNT_FASTEST_INTERVAL, scaled);
}
