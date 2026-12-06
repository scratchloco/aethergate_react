import { layout } from '../../theme';
import { LOGO_ASPECT, logoFlight, splashLogoSize } from '../splashHandoff';

// iPhone 16-ish window; launch logo frame as app/index.tsx lays it out (full content width, 96 tall).
const WINDOW = { width: 393, height: 852 };
const LAUNCH_LOGO = { x: 24, y: 83, width: 345, height: layout.logoHero };

describe('splashLogoSize', () => {
  it('matches the native splash: imageWidth wide, logo aspect kept', () => {
    const size = splashLogoSize();
    expect(size.width).toBe(layout.splashLogo);
    expect(size.width / size.height).toBeCloseTo(LOGO_ASPECT);
  });
});

describe('logoFlight', () => {
  it('lands the splash logo center on the launch logo center', () => {
    const f = logoFlight(WINDOW, LAUNCH_LOGO);
    expect(WINDOW.width / 2 + f.translateX).toBeCloseTo(LAUNCH_LOGO.x + LAUNCH_LOGO.width / 2);
    expect(WINDOW.height / 2 + f.translateY).toBeCloseTo(LAUNCH_LOGO.y + LAUNCH_LOGO.height / 2);
  });

  it('scales to the drawn logo height inside a wide frame (contentFit contain)', () => {
    const f = logoFlight(WINDOW, LAUNCH_LOGO);
    expect(splashLogoSize().height * f.scale).toBeCloseTo(layout.logoHero);
    expect(f.translateY).toBeLessThan(0); // moves up
  });

  it('scales to the frame width when the frame is narrower than the logo', () => {
    const narrow = { x: 0, y: 0, width: 60, height: layout.logoHero };
    const f = logoFlight(WINDOW, narrow);
    expect(splashLogoSize().width * f.scale).toBeCloseTo(60);
  });

  it('does not move when the target is the splash logo itself', () => {
    const { width, height } = splashLogoSize();
    const f = logoFlight(WINDOW, {
      x: (WINDOW.width - width) / 2,
      y: (WINDOW.height - height) / 2,
      width,
      height,
    });
    expect(f.translateX).toBeCloseTo(0);
    expect(f.translateY).toBeCloseTo(0);
    expect(f.scale).toBeCloseTo(1);
  });
});
