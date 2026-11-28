/** Game clock and countdown timer text. Ported from `HubActionWheelOverlay.swift`. */

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Game clock: `m:ss` under an hour, `h:mm:ss` after. Negative shows `0:00`. */
export function formatGameClock(seconds: number): string {
  const total = Math.max(0, Math.trunc(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}

/** Countdown overlay: `m:ss` from a minute up, plain seconds below. */
export function formatCountdownRemaining(seconds: number): string {
  const total = Math.max(0, Math.trunc(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m}:${pad2(s)}` : `${s}`;
}

export const MIN_COUNTDOWN_SECONDS = 10;
export const MAX_COUNTDOWN_SECONDS = 900;
export const DEFAULT_COUNTDOWN_SECONDS = 90;

/**
 * Timer lengths offered in Settings > Play shortcuts. 90 s is new (blueprint decision 5a):
 * the Swift app had no 90 s option, so its 90 s default showed as "1m".
 */
export const COUNTDOWN_OPTIONS_SECONDS = [60, 90, 180, 300, 600, 900] as const;

/**
 * Saved timer lengths are kept between 10 s and 15 minutes. The Swift app capped them at
 * 10 minutes while offering a 15m option, so picking 15m quietly gave 10m (fixed here).
 */
export function clampCountdownSeconds(seconds: number): number {
  return Math.min(MAX_COUNTDOWN_SECONDS, Math.max(MIN_COUNTDOWN_SECONDS, Math.round(seconds)));
}

/** The option to show as selected for a saved length. Ties go to the shorter option. */
export function nearestCountdownOption(seconds: number): number {
  let best: number = COUNTDOWN_OPTIONS_SECONDS[0];
  for (const o of COUNTDOWN_OPTIONS_SECONDS) {
    if (Math.abs(o - seconds) < Math.abs(best - seconds)) best = o;
  }
  return best;
}

/** Menu label: "1m", "1m 30s", "45s". */
export function countdownOptionLabel(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}s`;
  return s === 0 ? `${m}m` : `${m}m ${s}s`;
}
