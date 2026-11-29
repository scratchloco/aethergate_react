import { decideSwipe, revealProgress, toSeatFrame, type SwipeFlags } from '../swipe';

const normal: SwipeFlags = {
  role: 'normal',
  commanderModeOpen: false,
  lostForGood: false,
  optionsOpen: false,
};
const H = 200;

describe('toSeatFrame', () => {
  const round = (v: { x: number; y: number }) => ({ x: Math.round(v.x), y: Math.round(v.y) });

  it('keeps an unturned seat as is', () => {
    expect(round(toSeatFrame(10, -20, 0))).toEqual({ x: 10, y: -20 });
  });

  it('turns back a seat drawn a quarter turn clockwise', () => {
    // The seat's "right" points down the screen, its "up" points right on the screen.
    expect(round(toSeatFrame(0, 30, 90))).toEqual({ x: 30, y: 0 });
    expect(round(toSeatFrame(30, 0, 90))).toEqual({ x: 0, y: -30 });
  });

  it('turns back a far-side seat (quarter turn plus half turn)', () => {
    expect(round(toSeatFrame(0, 30, 270))).toEqual({ x: -30, y: 0 });
    expect(round(toSeatFrame(-30, 0, 270))).toEqual({ x: 0, y: -30 });
  });

  it('turns back a half turn', () => {
    expect(round(toSeatFrame(5, 7, 180))).toEqual({ x: -5, y: -7 });
  });
});

describe('decideSwipe', () => {
  it('sideways opens commander damage received', () => {
    expect(decideSwipe(60, 5, normal, H)).toBe('openIncoming');
    expect(decideSwipe(-60, 5, normal, H)).toBe('openIncoming');
  });

  it('short swipes do nothing', () => {
    expect(decideSwipe(40, 0, normal, H)).toBe('none');
    expect(decideSwipe(0, 40, normal, H)).toBe('none');
  });

  it('diagonal swipes do nothing', () => {
    expect(decideSwipe(60, 60, normal, H)).toBe('none');
  });

  it('up opens options, down opens commander damage dealt', () => {
    expect(decideSwipe(0, -60, normal, H)).toBe('openOptions');
    expect(decideSwipe(0, 60, normal, H)).toBe('openOutgoing');
  });

  it('a slow drag past 35% of the seat opens options', () => {
    expect(decideSwipe(0, -45, normal, 120)).toBe('openOptions');
    expect(decideSwipe(0, -30, normal, 200)).toBe('none');
  });

  it('down on open options closes them, a small nudge keeps them', () => {
    const open = { ...normal, optionsOpen: true };
    expect(decideSwipe(0, 60, open, H)).toBe('closeOptions');
    expect(decideSwipe(0, 20, open, H)).toBe('none');
    expect(decideSwipe(0, 80, open, 400)).toBe('closeOptions');
  });

  it('sideways does not open commander damage while options are open', () => {
    expect(decideSwipe(60, 0, { ...normal, optionsOpen: true }, H)).toBe('none');
  });

  it('the focus seat applies with a sideways swipe', () => {
    expect(
      decideSwipe(60, 0, { ...normal, role: 'incomingFocus', commanderModeOpen: true }, H),
    ).toBe('confirmCommander');
    expect(
      decideSwipe(60, 0, { ...normal, role: 'outgoingFocus', commanderModeOpen: true }, H),
    ).toBe('confirmCommander');
  });

  it('the dealt source applies by swiping back up', () => {
    const f = { ...normal, role: 'outgoingFocus' as const, commanderModeOpen: true };
    expect(decideSwipe(0, -60, f, H)).toBe('confirmCommander');
    expect(decideSwipe(0, 60, f, H)).toBe('none');
  });

  it('no options or commander swipes on other seats during a commander mode', () => {
    const f = { ...normal, role: 'commanderEditor' as const, commanderModeOpen: true };
    expect(decideSwipe(0, -60, f, H)).toBe('none');
    expect(decideSwipe(60, 0, f, H)).toBe('none');
  });

  it('the toxic seat applies sideways and ignores up and down', () => {
    const f = { ...normal, role: 'toxicEditor' as const };
    expect(decideSwipe(60, 0, f, H)).toBe('confirmToxic');
    expect(decideSwipe(0, -60, f, H)).toBe('none');
  });

  it('a seat lost to commander damage or poison cannot swipe', () => {
    const f = { ...normal, lostForGood: true };
    expect(decideSwipe(60, 0, f, H)).toBe('none');
    expect(decideSwipe(0, -60, f, H)).toBe('none');
    expect(decideSwipe(0, 60, f, H)).toBe('none');
  });
});

describe('revealProgress', () => {
  it('follows the finger over the seat height, at least 120', () => {
    expect(revealProgress(-100, false, 200)).toBeCloseTo(0.5);
    expect(revealProgress(-60, false, 80)).toBeCloseTo(0.5);
    expect(revealProgress(50, false, 200)).toBe(0);
    expect(revealProgress(100, true, 200)).toBeCloseTo(0.5);
    expect(revealProgress(-100, true, 200)).toBe(1);
  });
});
