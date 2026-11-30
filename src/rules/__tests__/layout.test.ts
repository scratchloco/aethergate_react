import {
  cellFlex,
  columnCount,
  hubPoint,
  isTopRowSeat,
  resolveLayoutStyle,
  seatFacing,
  seatFrames,
  supportedLayoutStyles,
  tableLayout,
  TABLE_LAYOUT_STYLES,
  tableLayoutInfo,
  type TableLayout,
} from '../layout';

/**
 * Compact picture of a layout: rows of column spans, "T" marks top rows, "g" grouped rows.
 * Column layouts: "C<weight>" then each seat's facing, top to bottom.
 */
function shape(layout: TableLayout): string[] {
  if (layout.columns) {
    return layout.rows.map((c) => `C${c.weight ?? 1} ${c.cells.map((s) => s.facing).join(',')}`);
  }
  return layout.rows.map(
    (r) =>
      (r.isTopRow ? 'T' : '-') +
      (r.isGroupedRow ? 'g' : ' ') +
      ' ' +
      r.cells.map((c) => c.columnSpan).join(','),
  );
}

function seatOrder(layout: TableLayout): number[] {
  return layout.rows.flatMap((r) => r.cells.map((c) => c.playerIndex));
}

describe('supported layout styles', () => {
  it.each([
    [2, ['classic', 'splitBands']],
    [3, ['classic', 'oneOneOne']],
    [4, ['classic', 'focusCenter', 'pinwheel']],
    [5, ['classic', 'edhrec', 'onePlusMany', 'focusCenter', 'twoTwoOne']],
    [6, ['classic', 'splitBands', 'onePlusMany']],
  ])('%i players', (count, styles) => {
    expect(supportedLayoutStyles(count)).toEqual(styles);
  });

  it('an unknown count only offers Classic', () => {
    expect(supportedLayoutStyles(7)).toEqual(['classic']);
  });
});

describe('resolveLayoutStyle', () => {
  it('keeps a saved style the count offers', () => {
    expect(resolveLayoutStyle(4, 'pinwheel')).toBe('pinwheel');
  });
  it('a removed style saved earlier falls back to Classic', () => {
    expect(resolveLayoutStyle(3, 'edhrec')).toBe('classic');
    expect(resolveLayoutStyle(3, 'focusCenter')).toBe('classic');
    expect(resolveLayoutStyle(3, 'onePlusMany')).toBe('classic');
    expect(resolveLayoutStyle(4, 'splitBands')).toBe('classic');
  });
  it('falls back to Classic for a style the count does not offer, junk or nothing', () => {
    expect(resolveLayoutStyle(3, 'splitBands')).toBe('classic');
    expect(resolveLayoutStyle(5, 'nonsense')).toBe('classic');
    expect(resolveLayoutStyle(6, undefined)).toBe('classic');
  });
});

describe('layout tables for every player count and style', () => {
  const expected: Record<string, string[]> = {
    'classic:2': ['T  1', '-  1'],
    'splitBands:2': ['T  1,1'],
    'classic:3': ['T  1,1', '-  2'],
    'oneOneOne:3': ['C1 left', 'C1 near', 'C1 right'],
    'classic:4': ['T  1,1', '-  1,1'],
    'focusCenter:4': ['T  2', '-  1,1', '-  2'],
    'pinwheel:4': ['C1 left', 'C2 far,near', 'C1 right'],
    'classic:5': ['T  1,1,1', '-g 1,1'],
    'edhrec:5': ['T  2', '-  1,1', '-  1,1'],
    'onePlusMany:5': ['Tg 1', '-  1,1,1,1'],
    'focusCenter:5': ['Tg 1', '-  1,1,1', '-g 1'],
    'twoTwoOne:5': ['C2 far,near', 'C2 far,near', 'C1 right'],
    'classic:6': ['T  1,1,1', '-  1,1,1'],
    'splitBands:6': ['Tg 1,1', '-g 1,1', '-g 1,1'],
    'onePlusMany:6': ['Tg 1', '-  1,1,1', '-g 1,1'],
  };

  for (const count of [2, 3, 4, 5, 6]) {
    for (const style of supportedLayoutStyles(count)) {
      it(`${style} with ${count} players`, () => {
        const layout = tableLayout(style, count);
        expect(shape(layout)).toEqual(expected[`${style}:${count}`]);
        // Every seat appears once, numbered top to bottom, left to right.
        expect(seatOrder(layout)).toEqual([...Array(count).keys()]);
      });
    }
  }

  it('covers every offered combination', () => {
    const offered = [2, 3, 4, 5, 6].flatMap((n) =>
      supportedLayoutStyles(n).map((s) => `${s}:${n}`),
    );
    expect(offered.sort()).toEqual(Object.keys(expected).sort());
  });

  it('an unsupported style draws Classic', () => {
    for (const count of [2, 3, 4, 5, 6]) {
      for (const style of TABLE_LAYOUT_STYLES) {
        if (supportedLayoutStyles(count).includes(style)) continue;
        expect(tableLayout(style, count)).toEqual(tableLayout('classic', count));
      }
    }
  });

  it('non-grouped rows fill the column count', () => {
    for (const count of [2, 3, 4, 5, 6]) {
      for (const style of supportedLayoutStyles(count)) {
        const layout = tableLayout(style, count);
        if (layout.columns) continue;
        const cols = columnCount(layout);
        for (const row of layout.rows) {
          if (row.isGroupedRow) continue;
          expect(row.cells.reduce((n, c) => n + c.columnSpan, 0)).toBe(cols);
        }
      }
    }
  });

  it('every row layout has at least one top row, listed first', () => {
    for (const count of [2, 3, 4, 5, 6]) {
      for (const style of supportedLayoutStyles(count)) {
        const layout = tableLayout(style, count);
        if (layout.columns) continue;
        const rows = layout.rows;
        expect(rows[0].isTopRow).toBe(true);
        const firstBottom = rows.findIndex((r) => !r.isTopRow);
        if (firstBottom >= 0) expect(rows.slice(firstBottom).every((r) => !r.isTopRow)).toBe(true);
      }
    }
  });
});

describe('seat widths', () => {
  it('grouped rows share equally, others follow column span', () => {
    const five = tableLayout('classic', 5);
    expect(five.rows[1].cells.map((c) => cellFlex(five.rows[1], c))).toEqual([1, 1]);
    const split = tableLayout('splitBands', 6);
    expect(split.rows[0].cells.map((c) => cellFlex(split.rows[0], c))).toEqual([1, 1]);
    const three = tableLayout('classic', 3);
    expect(cellFlex(three.rows[1], three.rows[1].cells[0])).toBe(2);
  });
});

describe('top-row seats (turned 180 degrees)', () => {
  it('classic 4: seats 0 and 1 are on the far side', () => {
    const layout = tableLayout('classic', 4);
    expect([0, 1, 2, 3].map((i) => isTopRowSeat(layout, i))).toEqual([true, true, false, false]);
  });
  it('split bands 2: both seats are on the far side', () => {
    const layout = tableLayout('splitBands', 2);
    expect([0, 1].map((i) => isTopRowSeat(layout, i))).toEqual([true, true]);
  });
});

describe('hub point', () => {
  it('sits on the seam between the top row and the rest', () => {
    // 2 rows, 4 pt gutter, 404 tall: rows are 200 each, seam at 202.
    expect(hubPoint(tableLayout('classic', 4), 800, 404, 4)).toEqual({ x: 400, y: 202 });
  });
  it('with three rows and one top row, sits under the first row', () => {
    // rows are (308 - 8) / 3 = 100, seam at 100 + 2.
    expect(hubPoint(tableLayout('focusCenter', 4), 600, 308, 4)).toEqual({ x: 300, y: 102 });
  });
  it('falls back to the center when every row is on one side', () => {
    expect(hubPoint(tableLayout('splitBands', 2), 600, 300, 4)).toEqual({ x: 300, y: 150 });
  });
});

describe('layout titles', () => {
  it.each([
    ['classic', 3, '2:1', '2, 1'],
    ['oneOneOne', 3, '1:1:1', '1, 1, 1'],
    ['focusCenter', 4, '1:2:1', '1, 2, 1'],
    ['pinwheel', 4, 'Pinwheel', 'Pinwheel'],
    ['edhrec', 5, '1:2:2', '1, 2, 2'],
    ['onePlusMany', 5, '1:4', '1, 4'],
    ['focusCenter', 5, '1:3:1', '1, 3, 1'],
    ['twoTwoOne', 5, '2:2:1', '2, 2, 1'],
    ['classic', 4, 'Classic', 'Classic'],
    ['onePlusMany', 6, 'One + Many', 'One plus Many'],
  ] as const)('%s with %i players is "%s"', (style, count, title, spoken) => {
    expect(tableLayoutInfo(style, count).title).toBe(title);
    expect(tableLayoutInfo(style, count).spokenTitle).toBe(spoken);
  });
});

describe('column layouts', () => {
  it('seats face their own side of the table', () => {
    const pin = tableLayout('pinwheel', 4);
    expect([0, 1, 2, 3].map((i) => seatFacing(pin, i))).toEqual(['left', 'far', 'near', 'right']);
    expect([0, 1, 2, 3].map((i) => isTopRowSeat(pin, i))).toEqual([false, true, false, false]);
  });

  it('row layouts face far on top rows and near elsewhere', () => {
    const layout = tableLayout('classic', 4);
    expect([0, 1, 2, 3].map((i) => seatFacing(layout, i))).toEqual(['far', 'far', 'near', 'near']);
  });

  it('pinwheel: columns 1:2:1 wide, the middle column split in two', () => {
    // 408 wide with 4 pt gutters: 400 of room, columns 100, 200, 100.
    const frames = seatFrames(tableLayout('pinwheel', 4), 408, 204, 4);
    expect(frames).toEqual([
      { playerIndex: 0, x: 0, y: 0, width: 100, height: 204 },
      { playerIndex: 1, x: 104, y: 0, width: 200, height: 100 },
      { playerIndex: 2, x: 104, y: 104, width: 200, height: 100 },
      { playerIndex: 3, x: 308, y: 0, width: 100, height: 204 },
    ]);
  });

  it('2:2:1: two columns of two, then one seat at the end', () => {
    // 508 wide: 500 of room, columns 200, 200, 100.
    const frames = seatFrames(tableLayout('twoTwoOne', 5), 508, 204, 4);
    expect(frames.map((f) => [f.x, f.y, f.width, f.height])).toEqual([
      [0, 0, 200, 100],
      [0, 104, 200, 100],
      [204, 0, 200, 100],
      [204, 104, 200, 100],
      [408, 0, 100, 204],
    ]);
  });

  it('pinwheel and 2:2:1 put the hub at the table center, on a seam', () => {
    expect(hubPoint(tableLayout('pinwheel', 4), 408, 204, 4)).toEqual({ x: 204, y: 102 });
    expect(hubPoint(tableLayout('twoTwoOne', 5), 508, 204, 4)).toEqual({ x: 254, y: 102 });
  });

  it('1:1:1 moves the hub off the middle seat onto the seam to its left', () => {
    // 608 wide: columns 200 each, the middle seat starts at 204.
    expect(hubPoint(tableLayout('oneOneOne', 3), 608, 300, 4)).toEqual({ x: 202, y: 150 });
  });
});
