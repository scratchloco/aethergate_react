import {
  cellFlex,
  columnCount,
  hubPoint,
  isTopRowSeat,
  resolveLayoutStyle,
  supportedLayoutStyles,
  tableLayout,
  TABLE_LAYOUT_STYLES,
  type TableLayout,
} from '../layout';

/** Compact picture of a layout: rows of column spans, "T" marks top rows, "g" grouped rows. */
function shape(layout: TableLayout): string[] {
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

describe('supported layout styles (same lists as the Swift picker)', () => {
  it.each([
    [2, ['classic', 'splitBands']],
    [3, ['classic', 'edhrec', 'focusCenter', 'onePlusMany']],
    [4, ['classic', 'focusCenter', 'splitBands']],
    [5, ['classic', 'edhrec', 'onePlusMany', 'focusCenter']],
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
    expect(resolveLayoutStyle(4, 'splitBands')).toBe('splitBands');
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
    'edhrec:3': ['T  2', '-  1,1'],
    'focusCenter:3': ['T  2', '-  1,1'],
    'onePlusMany:3': ['Tg 1', '-  1,1'],
    'classic:4': ['T  1,1', '-  1,1'],
    'focusCenter:4': ['T  2', '-  1,1', '-  2'],
    'splitBands:4': ['T  2,2', '-g 1,1'],
    'classic:5': ['T  1,1,1', '-g 1,1'],
    'edhrec:5': ['T  2', '-  1,1', '-  1,1'],
    'onePlusMany:5': ['Tg 1', '-  1,1,1,1'],
    'focusCenter:5': ['Tg 1', '-  1,1,1', '-g 1'],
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
        const cols = columnCount(layout);
        for (const row of layout.rows) {
          if (row.isGroupedRow) continue;
          expect(row.cells.reduce((n, c) => n + c.columnSpan, 0)).toBe(cols);
        }
      }
    }
  });

  it('every layout has at least one top row, listed first', () => {
    for (const count of [2, 3, 4, 5, 6]) {
      for (const style of supportedLayoutStyles(count)) {
        const rows = tableLayout(style, count).rows;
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
    const split = tableLayout('splitBands', 4);
    expect(split.rows[0].cells.map((c) => cellFlex(split.rows[0], c))).toEqual([2, 2]);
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
