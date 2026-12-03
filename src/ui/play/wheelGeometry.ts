/**
 * Where things sit over the table. Port of the placement math in `HubActionWheelOverlay.swift`
 * and the hub position hand-off in `ContentView.swift`.
 */

export type Point = { x: number; y: number };

/** Ring radius around the hub (Swift: 118). */
export const WHEEL_RING_RADIUS = 118;
/** Shortcut button size (Swift: 92 by 76). */
export const WHEEL_BUTTON = { width: 92, height: 76 } as const;
/** Center badge diameter (Swift: 92). */
export const WHEEL_BADGE = 92;
/** Height of the game clock block (Swift: 64). */
export const WHEEL_CLOCK_HEIGHT = 64;
/** Gap between the ring and the clock, and the clock and the screen edge (Swift: Space.l). */
const CLOCK_GAP = 16;

/**
 * A point on the table (which may be turned 90 degrees inside a portrait screen, and a further
 * half turn to hold its seats in place on a tablet) in screen coordinates. The table is centered
 * on the screen and turned about its middle.
 */
export function tableToScreen(
  p: Point,
  table: { width: number; height: number },
  screen: { width: number; height: number },
  rotated: boolean,
  flipped = false,
): Point {
  'worklet';
  // Offsets from the table's middle, turned clockwise by the drawing's turn.
  let dx = p.x - table.width / 2;
  let dy = p.y - table.height / 2;
  if (flipped) {
    dx = -dx;
    dy = -dy;
  }
  // A quarter turn clockwise: (dx, dy) becomes (-dy, dx).
  return rotated
    ? { x: screen.width / 2 - dy, y: screen.height / 2 + dx }
    : { x: screen.width / 2 + dx, y: screen.height / 2 + dy };
}

/** Button centers: the first at the top, then clockwise, evenly spaced. */
export function wheelPlacements(count: number, center: Point, radius = WHEEL_RING_RADIUS): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count - Math.PI / 2;
    return { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius };
  });
}

/** Middle of the game clock: above the ring, or below it when there is no room above. */
export function wheelClockCenter(center: Point, screenHeight: number): Point {
  const offset = WHEEL_RING_RADIUS + WHEEL_BUTTON.height / 2 + CLOCK_GAP + WHEEL_CLOCK_HEIGHT / 2;
  const above = center.y - offset;
  if (above - WHEEL_CLOCK_HEIGHT / 2 >= CLOCK_GAP) return { x: center.x, y: above };
  const below = Math.min(center.y + offset, screenHeight - WHEEL_CLOCK_HEIGHT / 2 - CLOCK_GAP);
  return { x: center.x, y: below };
}

/** The opposite of `tableToScreen`: a screen point in table coordinates. */
export function screenToTable(
  p: Point,
  table: { width: number; height: number },
  screen: { width: number; height: number },
  rotated: boolean,
  flipped = false,
): Point {
  'worklet';
  const sx = p.x - screen.width / 2;
  const sy = p.y - screen.height / 2;
  // Undo the quarter turn: screen offsets (sx, sy) become table offsets (sy, -sx).
  let dx = rotated ? sy : sx;
  let dy = rotated ? -sx : sy;
  if (flipped) {
    dx = -dx;
    dy = -dy;
  }
  return { x: table.width / 2 + dx, y: table.height / 2 + dy };
}
