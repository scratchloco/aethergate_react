/**
 * Which way the app may turn (large-screen plan, PR 3).
 *
 * Phones stay upright everywhere. Tablets and unfolded foldables (screen's shorter side 600 or
 * more) turn freely. iOS does this from the app config (iPhone: portrait, iPad: all four).
 * Android cannot tell phones from tablets in the manifest, so the manifest keeps portrait (phones
 * open upright) and the app frees the screen at runtime on a large screen, then locks it again
 * when a foldable folds back to its cover screen.
 *
 * Decided by the physical screen, not the window: a tablet in a narrow split screen is still a
 * tablet, and the system ignores orientation requests in split screen anyway.
 */
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect } from 'react';
import { Dimensions, Platform } from 'react-native';

import { isLargeScreenWindow } from './theme';

export type OrientationPolicy = 'portrait' | 'free';

/** Portrait on phones, free on tablets and unfolded foldables. */
export function orientationPolicyFor(screenWidth: number, screenHeight: number): OrientationPolicy {
  return isLargeScreenWindow(screenWidth, screenHeight) ? 'free' : 'portrait';
}

function applyPolicy(policy: OrientationPolicy): void {
  const request =
    policy === 'free'
      ? ScreenOrientation.unlockAsync()
      : ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  // The system may refuse (split screen, resizable windows). The layout adapts either way.
  request.catch(() => {});
}

/** Android: keeps the orientation policy in step with the screen, including fold and unfold. */
export function useOrientationPolicy(): void {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let current: OrientationPolicy | undefined;
    const update = () => {
      const { width, height } = Dimensions.get('screen');
      const next = orientationPolicyFor(width, height);
      if (next === current) return;
      current = next;
      applyPolicy(next);
    };
    update();
    const sub = Dimensions.addEventListener('change', update);
    return () => sub.remove();
  }, []);
}
