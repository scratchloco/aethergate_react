import {
  insetsForRotatedTable,
  SEAT_TEXT_BASE,
  seatFontScale,
  seatTextSizes,
  shouldRotateTable,
} from '../geometry';
import { rgbToHex } from '../seatColors';

describe('sideways table', () => {
  it('turns the table only when the window is taller than wide', () => {
    expect(shouldRotateTable(390, 844)).toBe(true);
    expect(shouldRotateTable(844, 390)).toBe(false);
    expect(shouldRotateTable(500, 500)).toBe(false);
  });

  it('puts each screen inset on the table side that ends up there after the turn', () => {
    // An iPhone with a notch on top and a home bar at the bottom. Turned clockwise, the
    // table's left edge is at the top of the screen and its right edge at the bottom.
    expect(insetsForRotatedTable({ top: 59, right: 0, bottom: 34, left: 0 })).toEqual({
      top: 0,
      left: 59,
      bottom: 0,
      right: 34,
    });
    expect(insetsForRotatedTable({ top: 1, right: 2, bottom: 3, left: 4 })).toEqual({
      top: 2,
      right: 3,
      bottom: 4,
      left: 1,
    });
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
});

describe('seat colors', () => {
  it('turns a 0..1 color into hex', () => {
    expect(rgbToHex({ r: 1, g: 159 / 255, b: 10 / 255 })).toBe('#FF9F0A');
    expect(rgbToHex({ r: 0, g: 0, b: 2 })).toBe('#0000FF');
  });
});
