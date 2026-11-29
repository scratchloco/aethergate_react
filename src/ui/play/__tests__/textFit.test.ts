import { fitFontSize, GLYPH_WIDTH, wrappedLineCount } from '../textFit';

describe('textFit', () => {
  it('wraps words greedily', () => {
    // Each 4-letter word is 4 * 0.5 * 10 = 20 wide; gap 3.
    expect(wrappedLineCount(['abcd', 'abcd', 'abcd'], 10, 43, 0.5)).toBe(2);
    expect(wrappedLineCount(['abcd', 'abcd', 'abcd'], 10, 66, 0.5)).toBe(1);
    expect(wrappedLineCount(['abcdefghij'], 10, 40, 0.5)).toBe(Infinity);
  });

  it('keeps the base size when it fits', () => {
    expect(
      fitFontSize('Not your best day', {
        base: 30,
        min: 10,
        width: 400,
        height: 200,
        glyph: GLYPH_WIDTH.heavy,
      }),
    ).toBe(30);
  });

  it('shrinks so the longest word fits the width and the lines fit the height', () => {
    const o = { base: 30, min: 8, width: 120, height: 60, glyph: GLYPH_WIDTH.heavy };
    const size = fitFontSize('Commander damage received', o);
    expect(size).toBeLessThan(30);
    const lines = wrappedLineCount(['Commander', 'damage', 'received'], size, 120, o.glyph);
    expect(lines * size * 1.2).toBeLessThanOrEqual(60);
  });

  it('respects a line limit', () => {
    const size = fitFontSize('one two three four', {
      base: 20,
      min: 4,
      width: 100,
      height: 1000,
      glyph: 0.5,
      maxLines: 1,
    });
    expect(wrappedLineCount(['one', 'two', 'three', 'four'], size, 100, 0.5)).toBe(1);
  });
});
