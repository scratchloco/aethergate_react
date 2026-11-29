/**
 * Seat swipes: turning a finger movement into what the seat should do.
 * Port of `seatSwipeGesture` in `PlayerSeat.swift` and the reveal rules in
 * `PlayerSeat+SeatOptions.swift` (03-screens-and-flows.md, "Seat gestures").
 *
 * Every function here is a worklet so the seat can decide on the UI thread the moment the
 * finger lifts, and only the final action goes to JavaScript.
 */

/** A drag must move this far to count as a swipe (Swift: DragGesture minimumDistance 28). */
export const SWIPE_MIN_DISTANCE = 28;
/** A swipe commits at this distance. */
export const SWIPE_COMMIT_DISTANCE = 52;
/** Sideways counts when it is at least this many times the up/down distance (and the other way round). */
export const SWIPE_DOMINANCE = 1.05;
/** The options reveal follows the finger over max(seat height, this). */
export const REVEAL_MIN_TRAVEL = 120;
/** Let go past this much reveal and the options open. */
export const REVEAL_OPEN_AT = 0.35;
/** With options open, let go below this much reveal and they close. */
export const REVEAL_KEEP_AT = 0.65;

/**
 * Turns a movement measured on the screen into the seat's own frame (the seat is drawn turned
 * by `degrees` clockwise), so "up" means away from the player sitting at that seat.
 * Same math on iOS and Android (07-hard-parts.md, item 2).
 */
export function toSeatFrame(dx: number, dy: number, degrees: number): { x: number; y: number } {
  'worklet';
  const r = (((degrees % 360) + 360) % 360) * (Math.PI / 180);
  const cos = Math.round(Math.cos(r) * 1e6) / 1e6;
  const sin = Math.round(Math.sin(r) * 1e6) / 1e6;
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
}

export type SeatRoleKind =
  | 'normal'
  | 'incomingFocus'
  | 'outgoingFocus'
  | 'commanderEditor'
  | 'toxicEditor'
  | 'otherDuringToxic';

export type SwipeFlags = {
  role: SeatRoleKind;
  /** A commander damage editor is open somewhere on the table. */
  commanderModeOpen: boolean;
  /** Lost to commander damage or poison: life, options and commander swipes are off. */
  lostForGood: boolean;
  /** This seat's options are open. */
  optionsOpen: boolean;
};

export type SwipeAction =
  | 'none'
  | 'confirmCommander'
  | 'confirmToxic'
  | 'openIncoming'
  | 'openOutgoing'
  | 'openOptions'
  | 'closeOptions';

/** Seat options may follow the finger up and down. */
export function canRevealOptions(f: SwipeFlags): boolean {
  'worklet';
  return !f.commanderModeOpen && f.role !== 'toxicEditor' && !f.lostForGood;
}

export function isVertical(x: number, y: number): boolean {
  'worklet';
  return Math.abs(y) >= Math.abs(x) * SWIPE_DOMINANCE;
}

export function isHorizontal(x: number, y: number): boolean {
  'worklet';
  return Math.abs(x) >= Math.abs(y) * SWIPE_DOMINANCE;
}

/** How far the options are revealed (0 closed, 1 open) for an up/down drag of `y` (negative is up). */
export function revealProgress(y: number, optionsOpen: boolean, seatHeight: number): number {
  'worklet';
  const travel = Math.max(seatHeight, REVEAL_MIN_TRAVEL);
  const raw = optionsOpen ? 1 - y / travel : -y / travel;
  return Math.min(1, Math.max(0, raw));
}

/** What a finished swipe does. `x`, `y` are in the seat's own frame (negative y is up). */
export function decideSwipe(x: number, y: number, f: SwipeFlags, seatHeight: number): SwipeAction {
  'worklet';
  if (isHorizontal(x, y)) {
    if (Math.abs(x) < SWIPE_COMMIT_DISTANCE) return 'none';
    if (f.role === 'incomingFocus' || f.role === 'outgoingFocus') return 'confirmCommander';
    if (f.role === 'toxicEditor') return 'confirmToxic';
    if (!f.commanderModeOpen && !f.optionsOpen && !f.lostForGood) return 'openIncoming';
    return 'none';
  }
  if (!isVertical(x, y)) return 'none';
  // Swipe down opened "commander damage dealt"; swiping back up applies it.
  if (f.role === 'outgoingFocus') return y <= -SWIPE_COMMIT_DISTANCE ? 'confirmCommander' : 'none';
  if (!canRevealOptions(f)) return 'none';
  const progress = revealProgress(y, f.optionsOpen, seatHeight);
  if (!f.optionsOpen) {
    if (y < -SWIPE_COMMIT_DISTANCE || progress > REVEAL_OPEN_AT) return 'openOptions';
    if (y > SWIPE_COMMIT_DISTANCE) return 'openOutgoing';
    return 'none';
  }
  if (y > SWIPE_COMMIT_DISTANCE || progress < REVEAL_KEEP_AT) return 'closeOptions';
  return 'none';
}
