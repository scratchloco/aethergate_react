import { Orientation } from 'expo-screen-orientation';

import { screenMoveToTable } from '../reorderGeometry';
import { drawTurn, holdFlip, tableAngleOnDevice, windowAngle } from '../tableHold';
import { screenToTable, tableToScreen } from '../wheelGeometry';

jest.mock('expo-screen-orientation', () => ({
  Orientation: {
    UNKNOWN: 0,
    PORTRAIT_UP: 1,
    PORTRAIT_DOWN: 2,
    LANDSCAPE_LEFT: 3,
    LANDSCAPE_RIGHT: 4,
  },
}));

/** The table is drawn a quarter turn when the window is portrait (taller than wide). */
const rotatedIn = (o: Orientation) =>
  o === Orientation.PORTRAIT_UP || o === Orientation.PORTRAIT_DOWN;

const ALL = [
  Orientation.PORTRAIT_UP,
  Orientation.LANDSCAPE_RIGHT,
  Orientation.PORTRAIT_DOWN,
  Orientation.LANDSCAPE_LEFT,
];

describe('holding the table in place', () => {
  it('maps each orientation to a quarter turn, and unknown to nothing', () => {
    expect(ALL.map(windowAngle)).toEqual([0, 90, 180, 270]);
    expect(windowAngle(Orientation.UNKNOWN)).toBeUndefined();
  });

  it.each(ALL)('keeps the table where it sat after opening in orientation %s', (start) => {
    const anchor = tableAngleOnDevice(windowAngle(start)!, rotatedIn(start), false);
    for (const now of ALL) {
      const rotated = rotatedIn(now);
      const flipped = holdFlip(anchor, windowAngle(now)!, rotated);
      expect(tableAngleOnDevice(windowAngle(now)!, rotated, flipped)).toBe(anchor);
    }
  });

  it('does not flip before the screen turns', () => {
    const anchor = tableAngleOnDevice(0, true, false);
    expect(holdFlip(anchor, 0, true)).toBe(false);
  });

  it('flips after a half turn of the screen', () => {
    const anchor = tableAngleOnDevice(0, true, false);
    expect(holdFlip(anchor, 180, true)).toBe(true);
  });

  it('leaves a resized split-screen window alone when its shape cannot match', () => {
    // Opened in a portrait window (turned a quarter); now a landscape-shaped window with the
    // device still upright.
    const anchor = tableAngleOnDevice(0, true, false);
    expect(holdFlip(anchor, 0, false)).toBe(false);
  });

  it('turns the drawing 0, 90, 180 or 270 degrees', () => {
    expect(drawTurn(false, false)).toBe(0);
    expect(drawTurn(true, false)).toBe(90);
    expect(drawTurn(false, true)).toBe(180);
    expect(drawTurn(true, true)).toBe(270);
  });
});

describe('finding points on a held table', () => {
  const table = { width: 1376, height: 1032 };
  const screen = { width: 1032, height: 1376 };

  it.each([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])('screenToTable undoes tableToScreen (rotated %s, flipped %s)', (rotated, flipped) => {
    const s = rotated ? screen : table;
    for (const p of [
      { x: 0, y: 0 },
      { x: 100, y: 900 },
      { x: 1376, y: 1032 },
    ]) {
      const back = screenToTable(
        tableToScreen(p, table, s, rotated, flipped),
        table,
        s,
        rotated,
        flipped,
      );
      expect(back.x).toBeCloseTo(p.x);
      expect(back.y).toBeCloseTo(p.y);
    }
  });

  it('puts the table corner in the opposite screen corner when flipped', () => {
    expect(tableToScreen({ x: 0, y: 0 }, table, table, false, true)).toEqual({ x: 1376, y: 1032 });
  });

  it('turns a drag the same way as the drawing', () => {
    // Flipped: dragging right on screen moves left on the table.
    const m = screenMoveToTable(10, 0, false, true);
    expect(m.x).toBeCloseTo(-10);
    expect(m.y).toBeCloseTo(0);
  });

  it('matches the old math when not flipped (phones)', () => {
    expect(
      tableToScreen(
        { x: 422, y: 195 },
        { width: 844, height: 390 },
        { width: 390, height: 844 },
        true,
      ),
    ).toEqual({
      x: 195,
      y: 422,
    });
  });
});
