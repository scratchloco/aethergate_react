/**
 * Haptics and the tap click. Port of `LifeHaptics.swift` (see 07-hard-parts.md, item 3).
 *
 * The click is the iOS keyboard click (system sound 1104), played by our own native module
 * (`modules/tap-click`, fallback 1 in 07-hard-parts.md item 3), like the Swift app. It starts
 * at once, follows the silent switch and the Keyboard Clicks setting, and mixes with music.
 * Expo Go and Android have no click (haptic only, fallback 2).
 * Every call fires the haptic and sound first; callers change the table after.
 */
import * as Haptics from 'expo-haptics';

import { TapClick } from '../../modules/tap-click';

/** Gap between the two heavy pulses when a seat is picked up for reordering. */
const PICK_UP_SECOND_PULSE_MS = 72;

function ignore(): void {}

function playClick(): void {
  try {
    TapClick?.play();
  } catch {
    // A failed click must never block a life change.
  }
}

/** Life, poison or commander damage changed by a tap or a hold tick: light haptic and click. */
export function damageTick(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignore);
  playClick();
}

/** A plain button or menu tap. */
export function tapFeedback(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignore);
}

/** A hold was recognized (hub hold, apply an edit). */
export function longPressFeedback(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(ignore);
}

/** Seat reorder: the hold on the handle is long enough. */
export function seatReorderArmed(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(ignore);
}

/** Seat reorder: the seat starts to follow the finger (double heavy pulse). */
export function seatReorderPickUp(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(ignore);
  setTimeout(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(ignore);
  }, PICK_UP_SECOND_PULSE_MS);
}

/** Two seats swapped, or the match was won. */
export function successFeedback(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignore);
}
