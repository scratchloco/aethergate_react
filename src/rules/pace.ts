/** Pace nudge timing. Ported from `evaluatePaceNudgeIfNeeded` in `ContentView.swift`. */

/** How often the table checks whether it has gone quiet (Swift: every 30 s). */
export const PACE_CHECK_INTERVAL_MS = 30_000;

/** True once nobody has changed anything for `minutes`. */
export function isPaceNudgeDue(lastActivityAt: number, now: number, minutes: number): boolean {
  return now - lastActivityAt >= minutes * 60_000;
}
