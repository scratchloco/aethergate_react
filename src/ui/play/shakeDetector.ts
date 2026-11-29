/**
 * Shake detection from accelerometer readings (07-hard-parts.md, item 8): a shake is a few
 * hard jolts (over 2.5 g) within half a second, then a 1.2 s rest before the next one.
 */

export const SHAKE_SAMPLE_MS = 20;
export const SHAKE_THRESHOLD_G = 2.5;
export const SHAKE_JOLTS = 3;
export const SHAKE_WINDOW_MS = 500;
/** Swift: at most one shake every 1.2 s. */
export const SHAKE_COOLDOWN_MS = 1200;

export type ShakeDetector = {
  /** One reading in g (gravity included). Returns true when this reading completes a shake. */
  add: (x: number, y: number, z: number, at: number) => boolean;
};

export function createShakeDetector(): ShakeDetector {
  let jolts: number[] = [];
  let lastShakeAt = -Infinity;
  return {
    add(x, y, z, at) {
      if (Math.hypot(x, y, z) < SHAKE_THRESHOLD_G) return false;
      jolts = jolts.filter((t) => at - t <= SHAKE_WINDOW_MS);
      jolts.push(at);
      if (jolts.length < SHAKE_JOLTS || at - lastShakeAt < SHAKE_COOLDOWN_MS) return false;
      jolts = [];
      lastShakeAt = at;
      return true;
    },
  };
}
