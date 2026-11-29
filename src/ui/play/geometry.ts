/**
 * Geometry for the sideways table (07-hard-parts.md, item 2).
 *
 * In portrait the whole table is drawn turned 90 degrees clockwise so seats sit along the
 * long edges like a real table. The table runs edge to edge, so no safe-area insets apply.
 */
/** True when the table should be turned (window taller than wide). */
export function shouldRotateTable(width: number, height: number): boolean {
  return height > width;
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

/** Width of one tabular digit (or minus sign) as a share of the font size, rounded bold. */
const DIGIT_WIDTH_RATIO = 0.62;
/** Room kept on each side for the "-" and "+" glyphs. */
const LIFE_SIDE_ROOM_RATIO = 0.08;

/**
 * Life number size that fits the seat's width (Swift: minimumScaleFactor 0.38), worked out
 * once per change instead of letting the text view shrink itself by measuring repeatedly.
 * `sidePadding` is the space kept free on each side (seat padding plus the chip slot).
 */
export function lifeFontToFit(
  size: number,
  characters: number,
  seatWidth: number,
  sidePadding: number,
): number {
  if (seatWidth <= 0 || characters <= 0) return size;
  const room = Math.max(0, seatWidth * (1 - 2 * LIFE_SIDE_ROOM_RATIO) - sidePadding * 2);
  const fits = room / (characters * DIGIT_WIDTH_RATIO);
  return Math.max(size * 0.38, Math.min(size, fits));
}
