/**
 * Hidden Dev Mode: tapping the version in Settings 5 times in a row turns it on or off. A pause
 * longer than `DEV_MODE_TAP_GAP_MS` between taps starts the count again.
 */
export const DEV_MODE_TAPS = 5;
export const DEV_MODE_TAP_GAP_MS = 1500;

export type TapCount = { count: number; lastAt: number };

export const NO_TAPS: TapCount = { count: 0, lastAt: 0 };

/** The count after one more tap at `now`. Reaching `DEV_MODE_TAPS` flips Dev Mode. */
export function countTap(prev: TapCount, now: number): TapCount {
  const continues = prev.count > 0 && now - prev.lastAt <= DEV_MODE_TAP_GAP_MS;
  return { count: continues ? prev.count + 1 : 1, lastAt: now };
}

export function togglesDevMode(taps: TapCount): boolean {
  return taps.count >= DEV_MODE_TAPS;
}
