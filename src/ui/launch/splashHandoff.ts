/**
 * Splash to launch screen handoff. The native splash shows the logo centered; a JS copy of
 * the splash (SplashHandoff) replaces it frame for frame, then flies the logo up into its
 * place on the launch screen. The launch screen reports where its logo sits and keeps its own
 * logo hidden until the flight lands, so only one logo is ever visible.
 */
import { useSyncExternalStore } from 'react';

import { layout } from '../theme';

/** Width over height of assets/images/logo.png (600 x 471). */
export const LOGO_ASPECT = 600 / 471;

/** A frame in window coordinates. */
export type Rect = { x: number; y: number; width: number; height: number };

/** How to move the splash logo onto the launch logo: translate first, then scale. */
export type LogoFlight = { translateX: number; translateY: number; scale: number };

/** The splash logo's size: `imageWidth` wide (app.config.ts), aspect kept. */
export function splashLogoSize(): { width: number; height: number } {
  return { width: layout.splashLogo, height: layout.splashLogo / LOGO_ASPECT };
}

/**
 * The move from the splash logo (centered in a `window` sized overlay) to the launch logo.
 * `target` is the launch logo's image frame; the art is drawn inside it with contentFit
 * "contain", so the visible logo is the largest box of LOGO_ASPECT that fits, centered.
 */
export function logoFlight(window: { width: number; height: number }, target: Rect): LogoFlight {
  const start = splashLogoSize();
  const visibleHeight = Math.min(target.height, target.width / LOGO_ASPECT);
  return {
    translateX: target.x + target.width / 2 - window.width / 2,
    translateY: target.y + target.height / 2 - window.height / 2,
    scale: visibleHeight / start.height,
  };
}

/** Measures the launch logo in window coordinates (undefined if it is not on screen). */
export type LogoMeasurer = () => Promise<Rect | undefined>;

type State = { measure?: LogoMeasurer; landed: boolean };

let state: State = { landed: false };
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The launch screen offers a way to measure its logo. It is measured right before the flight,
 * after safe area insets and fonts have settled. Returns the unregister function.
 */
export function registerLaunchLogo(measure: LogoMeasurer): () => void {
  set({ measure });
  return () => {
    if (state.measure === measure) set({ measure: undefined });
  };
}

/** The flight is over (or skipped): the launch screen shows its own logo from now on. */
export function markLogoLanded() {
  if (!state.landed) set({ landed: true });
}

/** How to measure the launch logo, once the launch screen is mounted. */
export function useLaunchLogoMeasurer(): LogoMeasurer | undefined {
  return useSyncExternalStore(subscribe, () => state.measure);
}

/** True once the splash logo has landed and the launch screen should show its own logo. */
export function useLogoLanded(): boolean {
  return useSyncExternalStore(subscribe, () => state.landed);
}
