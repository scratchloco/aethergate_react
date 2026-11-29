/**
 * Shake to roll. iOS tells apps about shakes; Android does not, so both read the accelerometer
 * the same way (07-hard-parts.md, item 8): about 50 readings a second, and a shake is a few
 * hard jolts (over 2.5 g) within half a second. The table then waits 1.2 s before the next one.
 */
import { Accelerometer } from 'expo-sensors';
import { useEffect, useRef } from 'react';

import { createShakeDetector, SHAKE_SAMPLE_MS } from './shakeDetector';

/** Calls `onShake` on a shake while `enabled`. The sensor is off otherwise, to save battery. */
export function useShake(enabled: boolean, onShake: () => void): void {
  const latest = useRef(onShake);
  useEffect(() => {
    latest.current = onShake;
  });
  useEffect(() => {
    if (!enabled) return;
    const detector = createShakeDetector();
    let sub: { remove: () => void } | undefined;
    try {
      Accelerometer.setUpdateInterval(SHAKE_SAMPLE_MS);
      sub = Accelerometer.addListener(({ x, y, z }) => {
        if (detector.add(x, y, z, Date.now())) latest.current();
      });
    } catch {
      // No accelerometer (simulator, web): shake just does nothing.
    }
    return () => sub?.remove();
  }, [enabled]);
}
