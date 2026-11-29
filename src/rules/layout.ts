/**
 * How seats are arranged on the table for 2 to 6 players. Ported from `PlayTableLayout.swift`.
 *
 * A layout is a list of rows from the far side of the table to the near side. Top-row seats
 * are turned 180 degrees so each player reads their own seat; the hub button sits on the seam
 * between the top rows and the rest.
 */

export const TABLE_LAYOUT_STYLES = [
  'classic',
  'splitBands',
  'focusCenter',
  'onePlusMany',
  'edhrec',
] as const;
export type TableLayoutStyle = (typeof TABLE_LAYOUT_STYLES)[number];

export const TABLE_LAYOUT_INFO: Record<TableLayoutStyle, { title: string; subtitle: string }> = {
  classic: { title: 'Classic', subtitle: 'Balanced rows for table play' },
  splitBands: { title: 'Split Bands', subtitle: 'Rows grouped into wider bands' },
  focusCenter: { title: 'Focus Center', subtitle: 'Center-focused arrangement' },
  onePlusMany: { title: 'One + Many', subtitle: 'One anchor seat plus grouped seats' },
  edhrec: { title: 'EDHRec', subtitle: 'Top anchor with split rows below' },
};

export type LayoutCell = {
  playerIndex: number;
  /** Columns this seat covers. Cells in one row add up to the table's column count. */
  columnSpan: number;
};

export type LayoutRow = {
  cells: LayoutCell[];
  /** Far side of the table: seats are turned 180 degrees. */
  isTopRow: boolean;
  /** Seats share the full width equally (e.g. two seats centered under three). */
  isGroupedRow: boolean;
};

export type TableLayout = { rows: LayoutRow[] };

/** Styles offered for a player count, in picker order. */
export function supportedLayoutStyles(playerCount: number): TableLayoutStyle[] {
  switch (playerCount) {
    case 2:
      return ['classic', 'splitBands'];
    case 3:
      return ['classic', 'edhrec', 'focusCenter', 'onePlusMany'];
    case 4:
      return ['classic', 'focusCenter', 'splitBands'];
    case 5:
      return ['classic', 'edhrec', 'onePlusMany', 'focusCenter'];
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
    case 'splitBands:4':
      return build([
        { spans: [2, 2], top: true },
        { spans: [1, 1], top: false, grouped: true },
      ]);
    case 'splitBands:6':
      return build([
        { spans: [1, 1], top: true, grouped: true },
        { spans: [1, 1], top: false, grouped: true },
        { spans: [1, 1], top: false, grouped: true },
      ]);
    case 'focusCenter:3':
    case 'edhrec:3':
      return build([
        { spans: [2], top: true },
        { spans: [1, 1], top: false },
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
    case 'onePlusMany:3':
      return build([
        { spans: [1], top: true, grouped: true },
        { spans: [1, 1], top: false },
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

/** The widest row's column count. */
export function columnCount(layout: TableLayout): number {
  return Math.max(1, ...layout.rows.map((r) => r.cells.reduce((n, c) => n + c.columnSpan, 0)));
}

/**
 * How wide a seat is, as flex weight inside its row. Grouped rows share the width equally;
 * other rows split by column span. With equal gutters this gives the same widths as SwiftUI's Grid.
 */
export function cellFlex(row: LayoutRow, cell: LayoutCell): number {
  return row.isGroupedRow ? 1 : cell.columnSpan;
}

/** Seats on the far side of the table. */
export function isTopRowSeat(layout: TableLayout, playerIndex: number): boolean {
  return layout.rows.some((r) => r.isTopRow && r.cells.some((c) => c.playerIndex === playerIndex));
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
  const n = layout.rows.length;
  const top = layout.rows.filter((r) => r.isTopRow).length;
  if (n === 0 || top === 0 || top === n) return { x: width / 2, y: height / 2 };
  const rowHeight = (height - (n - 1) * gutter) / n;
  return { x: width / 2, y: top * rowHeight + (top - 1) * gutter + gutter / 2 };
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
