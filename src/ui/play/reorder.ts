/**
 * Seat reorder: hold the handle on a seat, then drag it onto another seat to swap them.
 * Port of `SeatReorderController.swift` (03-screens-and-flows.md, "Seat reorder").
 *
 * The drag runs on the UI thread: the lifted seat follows the finger and the seat under the
 * finger lights up without waiting on JavaScript. Only the swap itself goes to the table.
 * The values below are shared by every seat on the table, so one seat's drag can block the
 * others' swipes and light up the seat it is over.
 */
import { makeMutable } from 'react-native-reanimated';

import type { TableGeometry } from './reorderGeometry';

export * from './reorderGeometry';

/** Seat whose handle is held or dragged (-1 for none). Seat swipes are off table-wide while set. */
export const reorderSource = makeMutable(-1);
/** The held seat has started to move with the finger. */
export const reorderDragging = makeMutable(false);
/** How far the lifted seat has moved, in table coordinates. */
export const reorderOffsetX = makeMutable(0);
export const reorderOffsetY = makeMutable(0);
/** Seat drawn lifted and following the finger (-1 for none). Stays set while it springs back. */
export const reorderLifted = makeMutable(-1);
/** Seat under the finger (-1 for none). */
export const reorderHover = makeMutable(-1);
export const tableGeometry = makeMutable<TableGeometry>({
  frames: [],
  table: { width: 0, height: 0 },
  screen: { width: 0, height: 0 },
  offsetY: 0,
  rotated: false,
  flipped: false,
});

/** Clears the shared drag state (end of a drag, or leaving the table). */
export function resetReorder(): void {
  'worklet';
  reorderSource.set(-1);
  reorderDragging.set(false);
  reorderLifted.set(-1);
  reorderOffsetX.set(0);
  reorderOffsetY.set(0);
  reorderHover.set(-1);
}
