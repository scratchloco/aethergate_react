import { cellFlex, hubPoint, seatFacing, seatFrames, type TableLayout } from '../../rules/layout';

/**
 * Geometry for the sideways table (07-hard-parts.md, item 2).
 *
 * In portrait the whole table is drawn turned 90 degrees clockwise so seats sit along the
 * long edges like a real table. The table runs edge to edge unless Avoid Dynamic Island is on.
 */
/** True when the table should be turned (window taller than wide). */
export function shouldRotateTable(width: number, height: number): boolean {
  return height > width;
}

export type TablePlacement = {
  /** The table's size before it is turned. */
  width: number;
  height: number;
  rotated: boolean;
  /** The part of the screen the table fills: everything below `offsetY`. */
  area: { width: number; height: number };
  offsetY: number;
};

/**
 * Where the table goes on a `width` x `height` screen. `islandInset` (the screen's top
 * safe-area inset, or 0) comes off the top only, so the table clears the Dynamic Island and
 * still reaches the bottom of the screen.
 */
export function tableSize(width: number, height: number, islandInset: number): TablePlacement {
  const rotated = shouldRotateTable(width, height);
  const offsetY = Math.min(height, Math.max(0, islandInset));
  const tall = height - offsetY;
  return {
    ...(rotated ? { width: tall, height: width } : { width, height: tall }),
    rotated,
    area: { width, height: tall },
    offsetY,
  };
}

type Size = { width: number; height: number };

/**
 * The size the table lays out in: the play screen as measured, or the window until the first
 * layout. On Android the window can leave out the status and navigation bars while the app
 * still draws edge to edge (Expo Go does this), so sizing from the window alone stopped the
 * table short of the bottom of the screen. On iOS the two are the same.
 */
export function tableScreenSize(measured: Size, window: Size): Size {
  return measured.width > 0 && measured.height > 0 ? measured : window;
}

/**
 * Shorter side of the largest phone window (iPhone Pro Max, 440 pt). Tables up to this size are
 * drawn at today's phone sizes; bigger tables (tablets, unfolded foldables) scale up from it.
 */
export const PHONE_TABLE_SHORT_SIDE = 440;
/** The hub (and later the wheel and popups) grow at most this much on big tables. */
export const CONTROL_SCALE_CAP = 1.5;

/**
 * How much bigger seats are drawn on a large table: the table's shorter side over the largest
 * phone's, never below 1. No cap, so seat numbers keep phone proportions on any tablet; the
 * existing shrink-to-fit still keeps text inside each seat.
 */
export function tableScaleFor(tableWidth: number, tableHeight: number): number {
  const shorter = Math.min(tableWidth, tableHeight);
  if (!Number.isFinite(shorter) || shorter <= PHONE_TABLE_SHORT_SIDE) return 1;
  return shorter / PHONE_TABLE_SHORT_SIDE;
}

/** The table scale for controls on the table (the hub): grows less, capped at 1.5x. */
export function controlScaleFor(tableScale: number): number {
  return Math.min(Math.max(1, tableScale), CONTROL_SCALE_CAP);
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

/** Distraction free draws the life number this much bigger (step 13), still shrinking to fit. */
export const DISTRACTION_FREE_LIFE_SCALE = 1.4;

/**
 * Sizes for a seat of the given height: the base sizes times the text-size multiplier,
 * shrunk together if the life number and name would not fit (Swift: minimumScaleFactor).
 * `showName` is false where only the number shows; `distractionFree` also makes it bigger.
 */
export function seatTextSizes(
  seatHeight: number,
  scale: number,
  showName: boolean,
  distractionFree = false,
): SeatTextSizes {
  const b = SEAT_TEXT_BASE;
  const life = b.life * scale * (distractionFree ? DISTRACTION_FREE_LIFE_SCALE : 1);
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

/** The tap total chip: room for "-1000" (5 characters) at full size when there is space. */
export const CHIP_MAX_CHARACTERS = 5;
/** Chip text never goes smaller than this. */
const CHIP_MIN_FONT = 9;

/** Rough width of a life number on screen. */
export function lifeTextWidth(fontSize: number, characters: number): number {
  return fontSize * DIGIT_WIDTH_RATIO * characters;
}

export type ChipSlot = { slotWidth: number; fontSize: number };

/**
 * The slot beside the life number for the tap total chip, and the chip's text size.
 * The slot uses only the space left free beside the number (`freeSide`), so showing the
 * chip never shrinks or moves the number. It fits "-1000" at the normal chip size when
 * there is room; in a narrow seat the text shrinks to fit what is shown, so it never cuts off.
 * `chrome` is the space the chip takes around its text (gap, padding, outline).
 */
export function chipSlotSize(
  chipFont: number,
  characters: number,
  freeSide: number,
  chrome: number,
): ChipSlot {
  const ideal = chipFont * DIGIT_WIDTH_RATIO * CHIP_MAX_CHARACTERS + chrome;
  const slotWidth = Math.max(0, Math.min(ideal, freeSide));
  const textRoom = Math.max(0, slotWidth - chrome);
  const fits = textRoom / (Math.max(1, characters) * DIGIT_WIDTH_RATIO);
  return { slotWidth, fontSize: Math.max(CHIP_MIN_FONT, Math.min(chipFont, fits)) };
}

/**
 * How far the hub reaches into a seat: half the hub size for a seat on either side of the hub's
 * seam whose span covers the middle of the table (where the hub sits), otherwise 0.
 */
export function hubReach(
  layout: TableLayout,
  rowIndex: number,
  playerIndex: number,
  hubSize: number,
  grid?: { width: number; height: number; gutter: number },
): number {
  if (layout.columns) return grid ? columnsHubReach(layout, playerIndex, hubSize, grid) : 0;
  const rows = layout.rows;
  const lastTop = rows.reduce((last, row, i) => (row.isTopRow ? i : last), -1);
  if (lastTop < 0 || lastTop === rows.length - 1) return 0;
  if (rowIndex !== lastTop && rowIndex !== lastTop + 1) return 0;
  const row = rows[rowIndex];
  const total = row.cells.reduce((sum, c) => sum + cellFlex(row, c), 0);
  let start = 0;
  for (const c of row.cells) {
    const end = start + cellFlex(row, c) / total;
    if (c.playerIndex === playerIndex) {
      const margin = 0.02;
      return start < 0.5 - margin && end > 0.5 + margin ? hubSize / 2 : 0;
    }
    start = end;
  }
  return 0;
}

/**
 * Column layouts: half the hub size when the hub sits on the seam at the seat's top edge (the
 * edge facing away from its player) inside that edge's span, otherwise 0.
 */
function columnsHubReach(
  layout: TableLayout,
  playerIndex: number,
  hubSize: number,
  grid: { width: number; height: number; gutter: number },
): number {
  const f = seatFrames(layout, grid.width, grid.height, grid.gutter).find(
    (s) => s.playerIndex === playerIndex,
  );
  if (!f || f.width <= 0 || f.height <= 0) return 0;
  const hub = hubPoint(layout, grid.width, grid.height, grid.gutter);
  const near = grid.gutter / 2 + 0.5;
  const margin = 0.02;
  const within = (v: number, start: number, length: number) =>
    v > start + length * margin && v < start + length * (1 - margin);
  switch (seatFacing(layout, playerIndex)) {
    case 'near':
      return Math.abs(hub.y - f.y) <= near && within(hub.x, f.x, f.width) ? hubSize / 2 : 0;
    case 'far':
      return Math.abs(hub.y - (f.y + f.height)) <= near && within(hub.x, f.x, f.width)
        ? hubSize / 2
        : 0;
    case 'left':
      return Math.abs(hub.x - (f.x + f.width)) <= near && within(hub.y, f.y, f.height)
        ? hubSize / 2
        : 0;
    case 'right':
      return Math.abs(hub.x - f.x) <= near && within(hub.y, f.y, f.height) ? hubSize / 2 : 0;
  }
}
