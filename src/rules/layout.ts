/**
 * How seats are arranged on the table for 2 to 6 players. Ported from `PlayTableLayout.swift`.
 *
 * Most layouts are a list of rows from the far side of the table to the near side. Top-row
 * seats are turned 180 degrees so each player reads their own seat; the hub button sits on the
 * seam between the top rows and the rest.
 *
 * Column layouts (Pinwheel, 1:1:1, 2:2:1) list columns from left to right instead, with each
 * column's seats stacked from top to bottom. Each seat faces its own side of the table, so
 * seats at the ends are turned toward the player on that end.
 */

export const TABLE_LAYOUT_STYLES = [
  'classic',
  'splitBands',
  'focusCenter',
  'onePlusMany',
  'edhrec',
  'oneOneOne',
  'pinwheel',
  'twoTwoOne',
] as const;
export type TableLayoutStyle = (typeof TABLE_LAYOUT_STYLES)[number];

export type TableLayoutInfo = {
  title: string;
  /** Said by the screen reader in place of the title (e.g. "1, 2, 1" for "1:2:1"). */
  spokenTitle: string;
  subtitle: string;
};

const INFO: Record<TableLayoutStyle, TableLayoutInfo> = {
  classic: { title: 'Classic', spokenTitle: 'Classic', subtitle: 'Balanced rows for table play' },
  splitBands: {
    title: 'Split Bands',
    spokenTitle: 'Split Bands',
    subtitle: 'Rows grouped into wider bands',
  },
  focusCenter: {
    title: 'Focus Center',
    spokenTitle: 'Focus Center',
    subtitle: 'Center-focused arrangement',
  },
  onePlusMany: {
    title: 'One + Many',
    spokenTitle: 'One plus Many',
    subtitle: 'One anchor seat plus grouped seats',
  },
  edhrec: { title: 'EDHRec', spokenTitle: 'EDHRec', subtitle: 'Top anchor with split rows below' },
  oneOneOne: { title: '1:1:1', spokenTitle: '1, 1, 1', subtitle: 'Three seats side by side' },
  pinwheel: { title: 'Pinwheel', spokenTitle: 'Pinwheel', subtitle: 'One seat on each side' },
  twoTwoOne: { title: '2:2:1', spokenTitle: '2, 2, 1', subtitle: 'Four seats plus one at the end' },
};

/** Names that depend on the player count: rows read from the far side to the near side. */
const COUNT_TITLES: Partial<Record<string, string>> = {
  'classic:3': '2:1',
  'focusCenter:4': '1:2:1',
  'edhrec:5': '1:2:2',
  'onePlusMany:5': '1:4',
  'focusCenter:5': '1:3:1',
};

/** Title, spoken title and subtitle for a style at a player count. */
export function tableLayoutInfo(style: TableLayoutStyle, playerCount: number): TableLayoutInfo {
  const base = INFO[style];
  const title = COUNT_TITLES[`${style}:${playerCount}`];
  return title ? { ...base, title, spokenTitle: title.split(':').join(', ') } : base;
}

/** Which way a seat's text reads: toward the player on that side of the table. */
export type SeatFacing = 'near' | 'far' | 'left' | 'right';

/** Clockwise turn of a seat's content, in degrees, for each facing. */
export const FACING_DEGREES: Record<SeatFacing, number> = {
  near: 0,
  left: 90,
  far: 180,
  right: 270,
};

export type LayoutCell = {
  playerIndex: number;
  /** Columns this seat covers. Cells in one row add up to the table's column count. */
  columnSpan: number;
  /** Column layouts: the seat's facing. Row layouts take it from the row. */
  facing?: SeatFacing;
};

export type LayoutRow = {
  cells: LayoutCell[];
  /** Far side of the table: seats are turned 180 degrees. */
  isTopRow: boolean;
  /** Seats share the full width equally (e.g. two seats centered under three). */
  isGroupedRow: boolean;
  /** Column layouts: this column's share of the table width (default 1). */
  weight?: number;
};

export type TableLayout = {
  /** Rows (far side first), or for column layouts, columns (left first). */
  rows: LayoutRow[];
  /** Each entry in `rows` is a column of seats stacked top to bottom. */
  columns?: boolean;
};

/** Styles offered for a player count, in picker order. */
export function supportedLayoutStyles(playerCount: number): TableLayoutStyle[] {
  switch (playerCount) {
    case 2:
      return ['classic', 'splitBands'];
    case 3:
      return ['classic', 'oneOneOne'];
    case 4:
      return ['classic', 'focusCenter', 'pinwheel'];
    case 5:
      return ['classic', 'edhrec', 'onePlusMany', 'focusCenter', 'twoTwoOne'];
    case 6:
      return ['classic', 'splitBands', 'onePlusMany'];
    default:
      return ['classic'];
  }
}

/** The style to use: the saved one if this player count offers it, otherwise Classic. */
export function resolveLayoutStyle(
  playerCount: number,
  saved: string | undefined,
): TableLayoutStyle {
  const offered = supportedLayoutStyles(playerCount);
  return offered.find((s) => s === saved) ?? 'classic';
}

/**
 * Builds a layout from a compact spec: each row lists [column span] per seat in order,
 * seat numbers are handed out top to bottom, left to right.
 */
function build(rows: { spans: number[]; top: boolean; grouped?: boolean }[]): TableLayout {
  let next = 0;
  return {
    rows: rows.map((r) => ({
      isTopRow: r.top,
      isGroupedRow: r.grouped ?? false,
      cells: r.spans.map((columnSpan) => ({ playerIndex: next++, columnSpan })),
    })),
  };
}

/**
 * Builds a column layout: each column lists its seats' facings from top to bottom, with the
 * column's share of the width. Seat numbers go left to right, top to bottom.
 */
function buildColumns(columns: { facings: SeatFacing[]; weight: number }[]): TableLayout {
  let next = 0;
  return {
    columns: true,
    rows: columns.map((c) => ({
      isTopRow: false,
      isGroupedRow: false,
      weight: c.weight,
      cells: c.facings.map((facing) => ({ playerIndex: next++, columnSpan: 1, facing })),
    })),
  };
}

function classic(playerCount: number): TableLayout {
  switch (playerCount) {
    case 2:
      return build([
        { spans: [1], top: true },
        { spans: [1], top: false },
      ]);
    case 3:
      return build([
        { spans: [1, 1], top: true },
        { spans: [2], top: false },
      ]);
    case 4:
      return build([
        { spans: [1, 1], top: true },
        { spans: [1, 1], top: false },
      ]);
    case 5:
      return build([
        { spans: [1, 1, 1], top: true },
        { spans: [1, 1], top: false, grouped: true },
      ]);
    case 6:
      return build([
        { spans: [1, 1, 1], top: true },
        { spans: [1, 1, 1], top: false },
      ]);
    default:
      return { rows: [] };
  }
}

/** The layout for a style and player count (an unsupported style falls back to Classic). */
export function tableLayout(style: TableLayoutStyle, playerCount: number): TableLayout {
  const s = resolveLayoutStyle(playerCount, style);
  switch (`${s}:${playerCount}`) {
    case 'splitBands:2':
      return build([{ spans: [1, 1], top: true }]);
    case 'splitBands:6':
      return build([
        { spans: [1, 1], top: true, grouped: true },
        { spans: [1, 1], top: false, grouped: true },
        { spans: [1, 1], top: false, grouped: true },
      ]);
    case 'focusCenter:4':
      return build([
        { spans: [2], top: true },
        { spans: [1, 1], top: false },
        { spans: [2], top: false },
      ]);
    case 'focusCenter:5':
      return build([
        { spans: [1], top: true, grouped: true },
        { spans: [1, 1, 1], top: false },
        { spans: [1], top: false, grouped: true },
      ]);
    case 'edhrec:5':
      return build([
        { spans: [2], top: true },
        { spans: [1, 1], top: false },
        { spans: [1, 1], top: false },
      ]);
    case 'oneOneOne:3':
      return buildColumns([
        { facings: ['left'], weight: 1 },
        { facings: ['near'], weight: 1 },
        { facings: ['right'], weight: 1 },
      ]);
    case 'pinwheel:4':
      return buildColumns([
        { facings: ['left'], weight: 1 },
        { facings: ['far', 'near'], weight: 2 },
        { facings: ['right'], weight: 1 },
      ]);
    case 'twoTwoOne:5':
      return buildColumns([
        { facings: ['far', 'near'], weight: 2 },
        { facings: ['far', 'near'], weight: 2 },
        { facings: ['right'], weight: 1 },
      ]);
    case 'onePlusMany:5':
      return build([
        { spans: [1], top: true, grouped: true },
        { spans: [1, 1, 1, 1], top: false },
      ]);
    case 'onePlusMany:6':
      return build([
        { spans: [1], top: true, grouped: true },
        { spans: [1, 1, 1], top: false },
        { spans: [1, 1], top: false, grouped: true },
      ]);
    default:
      return classic(playerCount);
  }
}

/**
 * Two-Headed Giant: one row per team (seats 0+1, 2+3, 4+5), the first team on the far side
 * of the table (CR 810.3, teammates sit together). Used in place of the saved style.
 */
export function twoHeadedGiantLayout(playerCount: number): TableLayout {
  const teams = Math.floor(playerCount / 2);
  return build(
    Array.from({ length: teams }, (_, t) => ({ spans: [1, 1], top: t === 0, grouped: true })),
  );
}

/** The table's layout: the team layout in Two-Headed Giant, otherwise the chosen style. */
export function tableLayoutFor(
  style: TableLayoutStyle,
  playerCount: number,
  twoHeadedGiant: boolean,
): TableLayout {
  return twoHeadedGiant ? twoHeadedGiantLayout(playerCount) : tableLayout(style, playerCount);
}

/** The widest row's column count (column layouts: the number of columns). */
export function columnCount(layout: TableLayout): number {
  if (layout.columns) return Math.max(1, layout.rows.length);
  return Math.max(1, ...layout.rows.map((r) => r.cells.reduce((n, c) => n + c.columnSpan, 0)));
}

/**
 * How wide a seat is, as flex weight inside its row. Grouped rows share the width equally;
 * other rows split by column span. With equal gutters this gives the same widths as SwiftUI's Grid.
 */
export function cellFlex(row: LayoutRow, cell: LayoutCell): number {
  return row.isGroupedRow ? 1 : cell.columnSpan;
}

/** Which way a seat faces: far-side rows face far, column layouts say per seat. */
export function seatFacing(layout: TableLayout, playerIndex: number): SeatFacing {
  for (const row of layout.rows) {
    const cell = row.cells.find((c) => c.playerIndex === playerIndex);
    if (!cell) continue;
    if (layout.columns) return cell.facing ?? 'near';
    return row.isTopRow ? 'far' : 'near';
  }
  return 'near';
}

/** Seats on the far side of the table. */
export function isTopRowSeat(layout: TableLayout, playerIndex: number): boolean {
  return seatFacing(layout, playerIndex) === 'far';
}

/**
 * Where the hub button goes, inside a grid of `width` x `height` with equal row heights and
 * `gutter` between rows: on the seam between the last top row and the first other row,
 * centered across. Falls back to the center when every row is on one side.
 */
export function hubPoint(
  layout: TableLayout,
  width: number,
  height: number,
  gutter: number,
): { x: number; y: number } {
  if (layout.columns) return columnsHubPoint(layout, width, height, gutter);
  const n = layout.rows.length;
  const top = layout.rows.filter((r) => r.isTopRow).length;
  if (n === 0 || top === 0 || top === n) return { x: width / 2, y: height / 2 };
  const rowHeight = (height - (n - 1) * gutter) / n;
  return { x: width / 2, y: top * rowHeight + (top - 1) * gutter + gutter / 2 };
}

/**
 * Column layouts: the table's center when it falls on a seam (Pinwheel, 2:2:1). When a single
 * seat covers the center (1:1:1), the hub moves left onto the nearest seam between columns so
 * it never covers a life total.
 */
function columnsHubPoint(
  layout: TableLayout,
  width: number,
  height: number,
  gutter: number,
): { x: number; y: number } {
  const center = { x: width / 2, y: height / 2 };
  const frames = seatFrames(layout, width, height, gutter);
  const inside = frames.find(
    (f) =>
      center.x > f.x && center.x < f.x + f.width && center.y > f.y && center.y < f.y + f.height,
  );
  if (!inside || inside.x <= 0) return center;
  return { x: inside.x - gutter / 2, y: center.y };
}

export type SeatFrame = {
  playerIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * Where each seat sits inside a grid of `width` x `height`: equal row heights, seats sized by
 * `cellFlex`, `gutter` between rows and between seats. Same math as the play table's flex
 * layout, so seat reorder can tell which seat is under the finger without measuring.
 */
export function seatFrames(
  layout: TableLayout,
  width: number,
  height: number,
  gutter: number,
): SeatFrame[] {
  const n = layout.rows.length;
  if (n === 0) return [];
  if (layout.columns) {
    // Columns side by side by weight; seats in a column share its height equally.
    const weights = layout.rows.map((c) => c.weight ?? 1);
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    const roomX = width - (n - 1) * gutter;
    const out: SeatFrame[] = [];
    let x = 0;
    layout.rows.forEach((column, c) => {
      const w = (roomX * weights[c]) / totalWeight;
      const k = column.cells.length;
      const h = (height - (k - 1) * gutter) / k;
      column.cells.forEach((cell, i) => {
        out.push({ playerIndex: cell.playerIndex, x, y: i * (h + gutter), width: w, height: h });
      });
      x += w + gutter;
    });
    return out;
  }
  const rowHeight = (height - (n - 1) * gutter) / n;
  const frames: SeatFrame[] = [];
  layout.rows.forEach((row, r) => {
    const total = row.cells.reduce((sum, c) => sum + cellFlex(row, c), 0);
    const room = width - (row.cells.length - 1) * gutter;
    let x = 0;
    for (const cell of row.cells) {
      const w = (room * cellFlex(row, cell)) / total;
      frames.push({
        playerIndex: cell.playerIndex,
        x,
        y: r * (rowHeight + gutter),
        width: w,
        height: rowHeight,
      });
      x += w + gutter;
    }
  });
  return frames;
}
