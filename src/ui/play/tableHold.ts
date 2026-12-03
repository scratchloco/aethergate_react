/**
 * Holding the seats in place when a tablet turns mid-game (large-screen plan, PR 3).
 *
 * A tablet lying flat in the middle of the table has no clear "up", so a bump can make the
 * system turn the screen. iPad refuses orientation locks once split screen is on, and Android
 * 16+ ignores them on tablets, so the app holds the table itself: it remembers where the table
 * sat on the device when the table opened, and after a turn draws it a half turn further when
 * that keeps every seat facing the same edge of the device.
 *
 * The table is already drawn a quarter turn in a portrait window (`tableSize`). This adds the
 * half turn on top, so the drawing turns 0, 90, 180 or 270 degrees in all.
 */
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect, useRef, useState } from 'react';

/**
 * Clockwise angle of the window's top edge on the device, for each screen orientation.
 * Landscape left / right follow iOS's interface orientations (Expo matches Android to them).
 * If a device check shows the table flipping after a turn, these two are swapped.
 */
const WINDOW_ANGLE: Partial<Record<ScreenOrientation.Orientation, number>> = {
  [ScreenOrientation.Orientation.PORTRAIT_UP]: 0,
  [ScreenOrientation.Orientation.LANDSCAPE_RIGHT]: 90,
  [ScreenOrientation.Orientation.PORTRAIT_DOWN]: 180,
  [ScreenOrientation.Orientation.LANDSCAPE_LEFT]: 270,
};

/** Clockwise angle of the window on the device, or undefined while unknown. */
export function windowAngle(orientation: ScreenOrientation.Orientation): number | undefined {
  return WINDOW_ANGLE[orientation];
}

/** How the table is drawn turned inside the window, in degrees clockwise. */
export function drawTurn(rotated: boolean, flipped: boolean): number {
  return (rotated ? 90 : 0) + (flipped ? 180 : 0);
}

/** Where the table sits on the device: the window's angle plus the drawing's own turn. */
export function tableAngleOnDevice(
  windowDegrees: number,
  rotated: boolean,
  flipped: boolean,
): number {
  return (windowDegrees + drawTurn(rotated, flipped)) % 360;
}

/**
 * Whether to draw the table a half turn further so it sits where it did (`anchor`, degrees on
 * the device). False when the window's shape cannot match (a resized split-screen window).
 */
export function holdFlip(anchor: number, windowDegrees: number, rotated: boolean): boolean {
  if (tableAngleOnDevice(windowDegrees, rotated, false) === anchor) return false;
  return tableAngleOnDevice(windowDegrees, rotated, true) === anchor;
}

/**
 * True while the table should be drawn a half turn further to hold its seats in place.
 * `enabled` is false on phones, which never turn, so they always get false.
 */
export function useTableHold(rotated: boolean, enabled: boolean): boolean {
  // `anchor`: where the table sat on the device at the first known orientation after it opened.
  const [hold, setHold] = useState<{ degrees: number; anchor: number }>();
  const rotatedNow = useRef(rotated);
  useEffect(() => {
    rotatedNow.current = rotated;
  }, [rotated]);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const take = (o: ScreenOrientation.Orientation) => {
      const degrees = windowAngle(o);
      if (!live || degrees === undefined) return;
      setHold((h) => ({
        degrees,
        anchor: h?.anchor ?? tableAngleOnDevice(degrees, rotatedNow.current, false),
      }));
    };
    ScreenOrientation.getOrientationAsync()
      .then(take)
      .catch(() => {});
    const sub = ScreenOrientation.addOrientationChangeListener((e) =>
      take(e.orientationInfo.orientation),
    );
    return () => {
      live = false;
      sub.remove();
    };
  }, [enabled]);

  if (!enabled || hold === undefined) return false;
  return holdFlip(hold.anchor, hold.degrees, rotated);
}
