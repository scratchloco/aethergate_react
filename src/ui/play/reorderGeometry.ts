/**
 * Seat reorder math, kept apart from the shared drag values so it can be tested on its own.
 * See `reorder.ts`.
 */
import type { SeatFrame } from '../../rules';
import { toSeatFrame } from './swipe';
import { screenToTable, type Point } from './wheelGeometry';

/** Hold the handle this long before the seat can be dragged (Swift: 0.45 s). */
export const REORDER_HOLD_MS = 450;
/** The seat under the finger gets an orange outline this thick (Swift: Stroke.highlight). */
export const REORDER_HOVER_STROKE = 3;
/** Both seats flash an outline this thick after a swap (Swift: Stroke.highlightHeavy). */
export const SWAP_FLASH_STROKE = 4;
/** And grow this much while they flash. */
export const SWAP_FLASH_SCALE = 1.05;

/** Where the table sits on screen, so a finger can be found on it. */
export type TableGeometry = {
  frames: SeatFrame[];
  table: { width: number; height: number };
  /** The screen area the table fills, starting `offsetY` from the top of the screen. */
  screen: { width: number; height: number };
  offsetY: number;
  rotated: boolean;
  /** Drawn a further half turn to hold the seats in place (tablets). */
  flipped: boolean;
};

/** A movement on screen as a movement on the table (which may be turned 90, 180 or 270 degrees). */
export function screenMoveToTable(
  dx: number,
  dy: number,
  rotated: boolean,
  flipped = false,
): Point {
  'worklet';
  return toSeatFrame(dx, dy, (rotated ? 90 : 0) + (flipped ? 180 : 0));
}

/** The seat under a finger at screen point (`x`, `y`), other than `source`. -1 for none. */
export function dropTarget(geometry: TableGeometry, x: number, y: number, source: number): number {
  'worklet';
  const p = screenToTable(
    { x, y: y - geometry.offsetY },
    geometry.table,
    geometry.screen,
    geometry.rotated,
    geometry.flipped,
  );
  for (const f of geometry.frames) {
    if (f.playerIndex === source) continue;
    if (p.x >= f.x && p.x <= f.x + f.width && p.y >= f.y && p.y <= f.y + f.height) {
      return f.playerIndex;
    }
  }
  return -1;
}
