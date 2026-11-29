import {
  lifeFontToFit,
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
