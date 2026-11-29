/**
 * Geometry for the sideways table (07-hard-parts.md, item 2).
 *
 * In portrait the whole table is drawn turned 90 degrees clockwise so seats sit along the
 * long edges like a real table. The screen's safe-area insets then land on different sides
 * of the table.
 */
export type Insets = { top: number; right: number; bottom: number; left: number };

/** True when the table should be turned (window taller than wide). */
export function shouldRotateTable(width: number, height: number): boolean {
  return height > width;
}

/**
 * Screen insets as seen from inside the table turned 90 degrees clockwise.
 * After the turn the table's left edge is at the top of the screen, its right edge at the
 * bottom, its top edge on the right and its bottom edge on the left, so each inset goes
 * to that side. (The notch inset must land on the table's left, or the whole table is
 * pushed up and leaves a gap above the home bar.)
 */
export function insetsForRotatedTable(screen: Insets): Insets {
  return { top: screen.right, right: screen.bottom, bottom: screen.left, left: screen.top };
}

/** Text size multiplier: follows the system text size like `@ScaledMetric`, with a cap. */
export function seatFontScale(systemScale: number, cap: number): number {
  if (!Number.isFinite(systemScale) || systemScale <= 0) return 1;
  return Math.min(systemScale, cap);
}

export type SeatTextSizes = {
  life: number;
  name: number;
  glyph: number;
  chip: number;
  padding: number;
  spacing: number;
};

/** Seat text sizes from the Swift seat (life 70, name 28.6, side glyphs 30, chip 20). */
export const SEAT_TEXT_BASE: SeatTextSizes = {
  life: 70,
  name: 28.6,
  glyph: 30,
  chip: 20,
  padding: 12,
  spacing: 6,
};

/**
 * Sizes for a seat of the given height: the base sizes times the text-size multiplier,
 * shrunk together if the life number and name would not fit (Swift: minimumScaleFactor).
 * `showName` is false in distraction free, where only the number shows.
 */
export function seatTextSizes(seatHeight: number, scale: number, showName: boolean): SeatTextSizes {
  const b = SEAT_TEXT_BASE;
  const life = b.life * scale;
  const name = b.name * scale;
  const padding = b.padding * scale;
  const spacing = b.spacing * scale;
  const needed = life * 1.2 + (showName ? spacing + name * 1.25 : 0);
  const room = Math.max(0, seatHeight - padding * 2);
  const fit = seatHeight > 0 && needed > room ? Math.max(0.38, room / needed) : 1;
  return {
    life: life * fit,
    name: name * fit,
    glyph: b.glyph * scale,
    chip: b.chip * scale * Math.max(fit, 0.7),
    padding,
    spacing: spacing * fit,
  };
}
