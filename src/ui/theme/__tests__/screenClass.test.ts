import { isLargeScreenWindow, screenClassFor } from '../screenClass';

/** Portrait window sizes (points / dp). Sizes are the published logical resolutions. */
const PHONES: [string, number, number][] = [
  ['iPhone SE', 375, 667],
  ['iPhone 16', 393, 852],
  ['iPhone 16 Pro', 402, 874],
  ['iPhone 16 Pro Max', 440, 956],
  ['Pixel 9', 412, 923],
  ['Galaxy S25 Ultra', 412, 891],
  ['Galaxy Z Fold cover screen', 344, 882],
];

const TABLETS: [string, number, number][] = [
  ['iPad mini', 744, 1133],
  ['iPad Air 11 inch', 820, 1180],
  ['iPad Pro 13 inch', 1032, 1376],
  ['Pixel Tablet', 800, 1280],
];

describe('screen classes', () => {
  it.each(PHONES)('%s keeps the phone layout in portrait', (_, w, h) => {
    expect(screenClassFor(w)).toBe('compact');
    expect(isLargeScreenWindow(w, h)).toBe(false);
  });

  it.each(PHONES)('%s is never a large screen, even sideways', (_, w, h) => {
    expect(isLargeScreenWindow(h, w)).toBe(false);
  });

  it.each(TABLETS)('%s is a large screen in both orientations', (_, w, h) => {
    expect(isLargeScreenWindow(w, h)).toBe(true);
    expect(isLargeScreenWindow(h, w)).toBe(true);
    expect(screenClassFor(h)).toBe('expanded');
  });

  it('puts the breakpoints at 600 and 840', () => {
    expect(screenClassFor(599)).toBe('compact');
    expect(screenClassFor(600)).toBe('medium');
    expect(screenClassFor(839)).toBe('medium');
    expect(screenClassFor(840)).toBe('expanded');
  });

  it('gives a narrow split-screen window on a tablet the phone layout', () => {
    expect(screenClassFor(320)).toBe('compact');
    expect(isLargeScreenWindow(320, 1032)).toBe(false);
  });

  it('treats an unmeasured window as a phone', () => {
    expect(screenClassFor(0)).toBe('compact');
    expect(screenClassFor(Number.NaN)).toBe('compact');
    expect(isLargeScreenWindow(0, 0)).toBe(false);
  });
});
