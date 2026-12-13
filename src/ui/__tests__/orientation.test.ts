import { orientationPolicyFor } from '../orientation';

jest.mock('expo-screen-orientation', () => ({
  unlockAsync: jest.fn(() => Promise.resolve()),
  lockAsync: jest.fn(() => Promise.resolve()),
  OrientationLock: { PORTRAIT_UP: 3 },
}));

describe('orientation policy', () => {
  it.each([
    ['iPhone SE', 375, 667],
    ['iPhone 16 Pro Max', 440, 956],
    ['Pixel 9', 412, 923],
    ['Galaxy Z Fold cover screen', 344, 882],
  ])('%s stays upright, held either way', (_, w, h) => {
    expect(orientationPolicyFor(w, h)).toBe('portrait');
    expect(orientationPolicyFor(h, w)).toBe('portrait');
  });

  it.each([
    ['iPad mini', 744, 1133],
    ['Pixel Tablet', 800, 1280],
    ['unfolded foldable', 700, 840],
  ])('%s turns freely', (_, w, h) => {
    expect(orientationPolicyFor(w, h)).toBe('free');
    expect(orientationPolicyFor(h, w)).toBe('free');
  });

  it('treats an unmeasured screen as a phone', () => {
    expect(orientationPolicyFor(0, 0)).toBe('portrait');
  });
});
