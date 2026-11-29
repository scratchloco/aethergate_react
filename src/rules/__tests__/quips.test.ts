import { DEFEAT_QUIPS, NSFW_QUIP_WEIGHT, pickQuip, quipPool, type QuipLine } from '../quips';

describe('quips', () => {
  it('leaves NSFW lines out unless allowed', () => {
    const safe = quipPool(DEFEAT_QUIPS, false);
    expect(safe.length).toBeGreaterThan(0);
    expect(safe.every((l) => !l.isNSFW)).toBe(true);
    expect(quipPool(DEFEAT_QUIPS, true)).toHaveLength(DEFEAT_QUIPS.length);
  });

  it('drops empty lines and trims', () => {
    const lines: QuipLine[] = [
      { text: '  hi  ', isNSFW: false },
      { text: '   ', isNSFW: false },
    ];
    expect(quipPool(lines, false)).toEqual([{ text: 'hi', isNSFW: false }]);
  });

  it('weights NSFW lines when allowed', () => {
    const lines: QuipLine[] = [
      { text: 'clean', isNSFW: false },
      { text: 'dirty', isNSFW: true },
    ];
    const total = 1 + NSFW_QUIP_WEIGHT;
    // The first 1/total of the range picks the clean line, the rest the NSFW one.
    expect(pickQuip(lines, true, 'x', () => 0)).toBe('clean');
    expect(pickQuip(lines, true, 'x', () => 0.99 / total)).toBe('clean');
    expect(pickQuip(lines, true, 'x', () => 1.01 / total)).toBe('dirty');
    expect(pickQuip(lines, true, 'x', () => 0.999999)).toBe('dirty');
    expect(pickQuip(lines, false, 'x', () => 0.999999)).toBe('clean');
  });

  it('falls back when nothing can be picked', () => {
    expect(pickQuip([{ text: 'dirty', isNSFW: true }], false, 'fallback')).toBe('fallback');
  });
});
