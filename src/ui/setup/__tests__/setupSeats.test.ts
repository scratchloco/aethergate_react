import { isLifePreset, resizeSeats } from '../setupSeats';

describe('New Game Setup seats', () => {
  it('keeps picks when growing and adds Guest seats', () => {
    expect(resizeSeats(['a', undefined, 'c'], 5)).toEqual([
      'a',
      undefined,
      'c',
      undefined,
      undefined,
    ]);
  });

  it('drops the last seats when shrinking', () => {
    expect(resizeSeats(['a', 'b', 'c', 'd'], 2)).toEqual(['a', 'b']);
  });

  it('starts all Guest', () => {
    expect(resizeSeats([], 4)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('knows the starting life presets', () => {
    expect([20, 30, 40, 60].every(isLifePreset)).toBe(true);
    expect(isLifePreset(25)).toBe(false);
  });
});
