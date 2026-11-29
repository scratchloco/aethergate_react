/**
 * Haptics and the tap click. Port of `LifeHaptics.swift` (see 07-hard-parts.md, item 3).
 *
 * The Swift app plays the iOS keyboard click (system sound 1104), which Expo cannot reach.
 * Instead a very short bundled click is loaded once into a few players and replayed in turn,
 * so a fast hold (up to 25 ticks a second) never waits on a player that is still busy.
 * The click follows the silent switch like the keyboard click does, and mixes with music.
 * Every call fires the haptic and sound first; callers change the table after.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

const CLICK_PLAYERS = 3;
/** The click is quieter than full volume, like the keyboard click. */
const CLICK_VOLUME = 0.6;
/** Gap between the two heavy pulses when a seat is picked up for reordering. */
const PICK_UP_SECOND_PULSE_MS = 72;

let players: AudioPlayer[] | undefined;
let nextPlayer = 0;

function ignore(): void {}

/** Loads the click. Safe to call more than once; also runs on the first tick if needed. */
export function prepareFeedback(): void {
  if (players) return;
  try {
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(
      ignore,
    );
    const source = require('../../assets/sounds/click.wav');
    players = Array.from({ length: CLICK_PLAYERS }, () => {
      const p = createAudioPlayer(source);
      p.volume = CLICK_VOLUME;
      return p;
    });
  } catch {
    // No audio (tests, or the device refused): haptics still work.
    players = [];
  }
}

function playClick(): void {
  prepareFeedback();
  if (!players || players.length === 0) return;
  const p = players[nextPlayer];
  nextPlayer = (nextPlayer + 1) % players.length;
  try {
    p.seekTo(0).catch(ignore);
    p.play();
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
