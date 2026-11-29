/**
 * Haptics and the tap click. Port of `LifeHaptics.swift` (see 07-hard-parts.md, item 3).
 *
 * The Swift app plays the iOS keyboard click (system sound 1104), which Expo Go cannot reach
 * and which we cannot copy into the app (it belongs to Apple). Until our own development
 * build can call the system sound directly (07-hard-parts.md, item 3, fallback 1), a soft
 * made-for-us "tock" (no noise, about 30 ms) stands in. A very short bundled click is loaded once into a few players and replayed in turn,
 * so a fast hold (up to 25 ticks a second) never waits on a player that is still busy. Each
 * player rewinds itself as soon as its click ends (playing a finished player without
 * rewinding first makes no sound on iOS).
 * The click follows the silent switch like the keyboard click does, and mixes with music.
 * Every call fires the haptic and sound first; callers change the table after.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

/**
 * Off for now. Expo's audio player is built for music (AVPlayer on iOS) and starts each
 * sound a little late, so the click trailed the buzz and made taps feel slow. It comes back
 * as the real iPhone keyboard click once our own development build can play system sounds.
 */
export const CLICK_ENABLED = false;
const CLICK_PLAYERS = 4;
/** Soft, like the keyboard click. */
const CLICK_VOLUME = 0.7;
/** Gap between the two heavy pulses when a seat is picked up for reordering. */
const PICK_UP_SECOND_PULSE_MS = 72;

/** A loaded click and whether it is rewound and ready to play at once. */
type ClickPlayer = { player: AudioPlayer; ready: boolean };

let players: ClickPlayer[] | undefined;
let nextPlayer = 0;

function ignore(): void {}

/** Loads the click. Safe to call more than once; also runs on the first tick if needed. */
export function prepareFeedback(): void {
  if (players) return;
  if (!CLICK_ENABLED) {
    players = [];
    return;
  }
  try {
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(
      ignore,
    );
    const source = require('../../assets/sounds/click.wav');
    players = Array.from({ length: CLICK_PLAYERS }, () => {
      const click: ClickPlayer = { player: createAudioPlayer(source), ready: true };
      click.player.volume = CLICK_VOLUME;
      // Rewind as soon as a click finishes, so the next play starts without waiting.
      click.player.addListener('playbackStatusUpdate', (status) => {
        if (!status.didJustFinish) return;
        click.player
          .seekTo(0)
          .then(() => {
            click.ready = true;
          })
          .catch(ignore);
      });
      return click;
    });
  } catch {
    // No audio (tests, or the device refused): haptics still work.
    players = [];
  }
}

function playClick(): void {
  prepareFeedback();
  if (!players || players.length === 0) return;
  const click = players[nextPlayer];
  nextPlayer = (nextPlayer + 1) % players.length;
  try {
    if (click.ready) {
      click.ready = false;
      click.player.play();
    } else {
      // Still playing or not rewound yet (very fast holds): rewind, then play.
      click.player
        .seekTo(0)
        .then(() => click.player.play())
        .catch(ignore);
    }
  } catch {
    // A failed click must never block a life change.
  }
}

/** Life, poison or commander damage changed by a tap or a hold tick: light haptic (and click when on). */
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
