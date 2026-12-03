import {
  chipSlotSize,
  lifeFontToFit,
  lifeTextWidth,
  SEAT_TEXT_BASE,
  seatFontScale,
  DISTRACTION_FREE_LIFE_SCALE,
  seatTextSizes,
  shouldRotateTable,
  tableScreenSize,
  tableSize,
} from '../geometry';
import { rgbToHex } from '../seatColors';

describe('sideways table', () => {
  it('turns the table only when the window is taller than wide', () => {
    expect(shouldRotateTable(390, 844)).toBe(true);
    expect(shouldRotateTable(844, 390)).toBe(false);
    expect(shouldRotateTable(500, 500)).toBe(false);
  });
});

describe('seat text sizes', () => {
  it('follows the system text size with a cap', () => {
    expect(seatFontScale(1, 1.6)).toBe(1);
    expect(seatFontScale(1.3, 1.6)).toBe(1.3);
    expect(seatFontScale(3, 1.6)).toBe(1.6);
    expect(seatFontScale(NaN, 1.6)).toBe(1);
  });

  it('uses the Swift sizes when the seat is tall enough', () => {
    const s = seatTextSizes(400, 1, true);
    expect(s.life).toBe(SEAT_TEXT_BASE.life);
    expect(s.name).toBe(SEAT_TEXT_BASE.name);
  });

  it('shrinks the number and name together in a short seat, never below 38%', () => {
    const s = seatTextSizes(120, 1, true);
    expect(s.life).toBeLessThan(SEAT_TEXT_BASE.life);
    expect(s.life / SEAT_TEXT_BASE.life).toBeCloseTo(s.name / SEAT_TEXT_BASE.name);
    expect(seatTextSizes(10, 1, true).life).toBeCloseTo(SEAT_TEXT_BASE.life * 0.38);
  });

  it('distraction free has more room for the number', () => {
    expect(seatTextSizes(120, 1, false).life).toBeGreaterThan(seatTextSizes(120, 1, true).life);
  });

  it('distraction free draws the life number bigger when the seat has room', () => {
    expect(seatTextSizes(400, 1, false, true).life).toBeCloseTo(
      SEAT_TEXT_BASE.life * DISTRACTION_FREE_LIFE_SCALE,
    );
    expect(seatTextSizes(400, 1, false, true).life).toBeGreaterThan(
      seatTextSizes(400, 1, false).life,
    );
    // Still shrinks to fit a short seat.
    expect(seatTextSizes(100, 1, false, true).life * 1.2).toBeLessThanOrEqual(100 - 24 + 0.01);
  });
});

describe('seat colors', () => {
  it('turns a 0..1 color into hex', () => {
    expect(rgbToHex({ r: 1, g: 159 / 255, b: 10 / 255 })).toBe('#FF9F0A');
    expect(rgbToHex({ r: 0, g: 0, b: 2 })).toBe('#0000FF');
  });
});

describe('life number fit', () => {
  it('keeps the full size when the number fits', () => {
    expect(lifeFontToFit(70, 2, 400, 12)).toBe(70);
  });
  it('shrinks long numbers in narrow seats, never below 38%', () => {
    const fitted = lifeFontToFit(70, 4, 160, 12);
    expect(fitted).toBeLessThan(70);
    expect(fitted).toBeGreaterThanOrEqual(70 * 0.38);
    expect(lifeFontToFit(70, 6, 20, 12)).toBeCloseTo(70 * 0.38);
  });
  it('uses the full size before the seat is measured', () => {
    expect(lifeFontToFit(70, 3, 0, 12)).toBe(70);
  });
});

describe('tap total chip slot', () => {
  const chrome = 4 + 8 + 2;

  it('fits "-1000" at full size when there is room', () => {
    const slot = chipSlotSize(20, 5, 120, chrome);
    expect(slot.fontSize).toBe(20);
    expect(slot.slotWidth).toBeCloseTo(20 * 0.62 * 5 + chrome);
  });

  it('uses only the free space and shrinks the text instead of cutting it off', () => {
    // Narrowest phone seat (One + Many, 5 players): about 48 pt free beside "40".
    const free = (208 - 24 - lifeTextWidth(70, 2)) / 2;
    for (const label of ['+100', '-1000']) {
      const slot = chipSlotSize(20, label.length, free, chrome);
      expect(slot.slotWidth).toBeLessThanOrEqual(free);
      expect(slot.fontSize * 0.62 * label.length + chrome).toBeLessThanOrEqual(
        slot.slotWidth + 0.001,
      );
      expect(slot.fontSize).toBeGreaterThan(10);
    }
  });

  it('short totals keep the full size', () => {
    expect(chipSlotSize(20, 2, 48, chrome).fontSize).toBe(20);
  });
});

describe('table size', () => {
  it('runs edge to edge without the island inset', () => {
    expect(tableSize(390, 844, 0)).toEqual({
      width: 844,
      height: 390,
      rotated: true,
      area: { width: 390, height: 844 },
      offsetY: 0,
    });
  });
  it('Avoid Dynamic Island takes the top inset off the top only', () => {
    // iPhone 15: 59 pt top inset. The table runs from 59 down to the bottom, 785 long.
    expect(tableSize(390, 844, 59)).toEqual({
      width: 785,
      height: 390,
      rotated: true,
      area: { width: 390, height: 785 },
      offsetY: 59,
    });
  });
  it('unturned tables lose the inset from their height', () => {
    expect(tableSize(844, 390, 20)).toMatchObject({ width: 844, height: 370, offsetY: 20 });
  });
});

describe('table screen size', () => {
  it('uses the measured screen, not the window, once it is laid out', () => {
    // Pixel 9 in Expo Go: the window leaves out the system bars (~77 dp) but the table's
    // view runs edge to edge. Sizing from the window left a black band under the table.
    expect(tableScreenSize({ width: 412, height: 923 }, { width: 412, height: 846 })).toEqual({
      width: 412,
      height: 923,
    });
  });
  it('falls back to the window before the first layout', () => {
    expect(tableScreenSize({ width: 0, height: 0 }, { width: 390, height: 844 })).toEqual({
      width: 390,
      height: 844,
    });
  });
});
