import {
  DEFEAT_QUIPS,
  LAUNCH_LOGO_QUIPS,
  launchLogoLines,
  nextLaunchLogoLine,
  NSFW_QUIP_WEIGHT,
  pickQuip,
  quipPool,
  type QuipLine,
} from '../quips';

describe('quips', () => {
  it('leaves NSFW lines out unless allowed', () => {
    const lines: QuipLine[] = [...DEFEAT_QUIPS, { text: 'dirty', isNSFW: true }];
    const safe = quipPool(lines, false);
    expect(safe).toHaveLength(DEFEAT_QUIPS.length);
    expect(safe.every((l) => !l.isNSFW)).toBe(true);
    expect(quipPool(lines, true)).toHaveLength(lines.length);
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

describe('launch logo hidden lines', () => {
  it('shows each line in order, then hides again', () => {
    let i: number | undefined;
    const seen: (number | undefined)[] = [];
    for (let n = 0; n < 4; n++) {
      i = nextLaunchLogoLine(i, 2);
      seen.push(i);
    }
    expect(seen).toEqual([0, 1, undefined, 0]);
  });

  it('stays hidden with no lines', () => {
    expect(nextLaunchLogoLine(undefined, 0)).toBeUndefined();
  });

  it('ships the two Swift lines, NSFW left out unless allowed', () => {
    expect(launchLogoLines(LAUNCH_LOGO_QUIPS, false)).toHaveLength(2);
    const lines = [
      { text: 'clean', isNSFW: false },
      { text: 'spicy', isNSFW: true },
    ];
    expect(launchLogoLines(lines, false)).toEqual(['clean']);
    expect(launchLogoLines(lines, true)).toEqual(['clean', 'spicy']);
  });

  it('falls back to the shipped safe lines when every line is NSFW and NSFW is off', () => {
    expect(launchLogoLines([{ text: 'spicy', isNSFW: true }], false)).toEqual(
      launchLogoLines(LAUNCH_LOGO_QUIPS, false),
    );
  });
});
