/**
 * First-time seat swipe hint. Port of `SeatSwipeHintCoordinator.swift`
 * (03-screens-and-flows.md, "First-time swipe hint").
 *
 * Once per install (Help can queue a replay), on the first table with nothing open over it:
 * wait 550 ms, then each seat in turn peeks its options grid half way (480 ms) and drops back
 * (220 ms), the next seat 110 ms later. Then the hub pulses for 1.35 s and a preview of the
 * shortcut wheel shows for 2 s. With Reduce Motion: no peeks and no pulse, just the preview for
 * 1.4 s. Distraction free skips it (and counts it as shown).
 */
import { IDLE_HINT, swipeHintReplayStore, tableUiStore, type HintState } from '../../state';

export const HINT_START_DELAY_MS = 550;
export const HINT_PEEK_MS = 480;
export const HINT_DROP_MS = 220;
export const HINT_NEXT_SEAT_MS = 110;
export const HINT_AFTER_SEATS_MS = 180;
export const HINT_HUB_PULSE_MS = 1350;
export const HINT_AFTER_PULSE_MS = 120;
export const HINT_PREVIEW_MS = 2000;
export const HINT_PREVIEW_REDUCED_MS = 1400;
export const HINT_PREVIEW_FADE_MS = 220;

export type HintDecision = 'run' | 'skip' | 'wait';

/**
 * Whether the hint should start now. `skip` means mark it shown without playing it
 * (distraction free). Swift plays it at most once per game unless a replay is queued.
 */
export function hintDecision(input: {
  hasShown: boolean;
  replayPending: boolean;
  distractionFree: boolean;
  alreadyRanThisGame: boolean;
  /** A commander, toxic or seat options edit is open. */
  seatBusy: boolean;
}): HintDecision {
  if (!input.replayPending && input.hasShown) return 'wait';
  if (!input.replayPending && input.alreadyRanThisGame) return 'wait';
  if (input.distractionFree) return 'skip';
  if (input.seatBusy) return 'wait';
  return 'run';
}

export type HintSteps = {
  set: (patch: Partial<HintState>) => void;
  /** Resolves false when the run was cancelled. */
  wait: (ms: number) => Promise<boolean>;
  tap: () => void;
};

/** The whole sequence. Returns true when it ran to the end (not cancelled). */
export async function playHint(
  steps: HintSteps,
  playerCount: number,
  reduceMotion: boolean,
  wheelPreview: boolean,
): Promise<boolean> {
  const { set, wait, tap } = steps;
  if (!(await wait(HINT_START_DELAY_MS))) return false;

  if (!reduceMotion) {
    for (let i = 0; i < playerCount; i++) {
      if (i > 0 && !(await wait(HINT_NEXT_SEAT_MS))) return false;
      set({ peekSeat: i });
      if (i === 0) tap();
      if (!(await wait(HINT_PEEK_MS))) return false;
      set({ peekSeat: undefined });
      if (!(await wait(HINT_DROP_MS))) return false;
    }
    if (!(await wait(HINT_AFTER_SEATS_MS))) return false;
  }

  if (!wheelPreview) return true;

  if (!reduceMotion) {
    set({ hubPulsing: true });
    tap();
    if (!(await wait(HINT_HUB_PULSE_MS))) return false;
    set({ hubPulsing: false });
    if (!(await wait(HINT_AFTER_PULSE_MS))) return false;
  }
  set({ wheelPreview: true });
  if (reduceMotion) tap();
  if (!(await wait(reduceMotion ? HINT_PREVIEW_REDUCED_MS : HINT_PREVIEW_MS))) return false;
  set({ wheelPreview: false });
  return wait(HINT_PREVIEW_FADE_MS);
}

// ---- Running it on the table ----

let run = 0;
const timers = new Set<ReturnType<typeof setTimeout>>();

function setHint(patch: Partial<HintState>): void {
  tableUiStore.setState({ hint: { ...tableUiStore.getState().hint, ...patch } });
}

function waitFor(id: number, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (id !== run) return resolve(false);
    const t = setTimeout(() => {
      timers.delete(t);
      resolve(id === run);
    }, ms);
    timers.add(t);
  });
}

/** Starts the hint. `onDone` runs only when it finishes (to mark it shown). */
export function startHint(options: {
  playerCount: number;
  reduceMotion: boolean;
  wheelPreview: boolean;
  tap: () => void;
  onDone: () => void;
}): void {
  const id = ++run;
  tableUiStore.setState({ hint: { ...IDLE_HINT, running: true } });
  void playHint(
    { set: setHint, wait: (ms) => waitFor(id, ms), tap: options.tap },
    options.playerCount,
    options.reduceMotion,
    options.wheelPreview,
  ).then((finished) => {
    if (!finished || id !== run) return;
    tableUiStore.setState({ hint: IDLE_HINT });
    swipeHintReplayStore.setState({ pending: false });
    options.onDone();
  });
}

/** Stops a running hint (leaving the table). It will play again next time. */
export function stopHint(): void {
  run++;
  timers.forEach(clearTimeout);
  timers.clear();
  tableUiStore.setState({ hint: IDLE_HINT });
}
