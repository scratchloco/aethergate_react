import {
  DEFAULT_SETTINGS,
  isWheelAvailable,
  updateSettings,
  wheelShortcuts,
} from '../../../state/settings';
import {
  IDLE_ROULETTE,
  isAnythingOpen,
  rouletteSeatView,
  tableUiStore,
} from '../../../state/tableUi';
import { createShakeDetector, SHAKE_COOLDOWN_MS } from '../shakeDetector';
import {
  tableToScreen,
  WHEEL_RING_RADIUS,
  wheelClockCenter,
  wheelPlacements,
} from '../wheelGeometry';

describe('shortcut wheel settings', () => {
  it('lists the shortcuts in wheel order', () => {
    expect(wheelShortcuts(DEFAULT_SETTINGS)).toEqual([
      'dice',
      'pace',
      'rematch',
      'timer',
      'goFirst',
    ]);
    const s = updateSettings(DEFAULT_SETTINGS, { hubWheelShowPaceMessage: false });
    expect(wheelShortcuts(s)).toEqual(['dice', 'rematch', 'timer', 'goFirst']);
  });

  it('is unavailable when the wheel is off or every shortcut is off', () => {
    expect(isWheelAvailable(DEFAULT_SETTINGS)).toBe(true);
    expect(
      isWheelAvailable(updateSettings(DEFAULT_SETTINGS, { hubWheelLongPressEnabled: false })),
    ).toBe(false);
    const none = updateSettings(DEFAULT_SETTINGS, {
      hubWheelShowDice: false,
      hubWheelShowPaceMessage: false,
      hubWheelShowResetLife: false,
      hubWheelShowCountdown: false,
      hubWheelShowStartingPlayer: false,
    });
    expect(isWheelAvailable(none)).toBe(false);
  });
});

describe('wheel geometry', () => {
  it('puts the first shortcut on top and goes clockwise', () => {
    const [top, right, bottom, left] = wheelPlacements(4, { x: 100, y: 300 });
    expect(top.x).toBeCloseTo(100);
    expect(top.y).toBeCloseTo(300 - WHEEL_RING_RADIUS);
    expect(right.x).toBeCloseTo(100 + WHEEL_RING_RADIUS);
    expect(bottom.y).toBeCloseTo(300 + WHEEL_RING_RADIUS);
    expect(left.x).toBeCloseTo(100 - WHEEL_RING_RADIUS);
  });

  it('puts the clock above the ring, or below when there is no room', () => {
    expect(wheelClockCenter({ x: 200, y: 420 }, 844).y).toBeLessThan(420 - WHEEL_RING_RADIUS);
    expect(wheelClockCenter({ x: 200, y: 150 }, 400).y).toBeGreaterThan(150 + WHEEL_RING_RADIUS);
  });

  it('maps a point on the sideways table to the portrait screen', () => {
    const screen = { width: 390, height: 844 };
    const table = { width: 844, height: 390 };
    // The middle stays the middle.
    expect(tableToScreen({ x: 422, y: 195 }, table, screen, true)).toEqual({ x: 195, y: 422 });
    // The table's top-left corner is the screen's top-right corner after a quarter turn clockwise.
    expect(tableToScreen({ x: 0, y: 0 }, table, screen, true)).toEqual({ x: 390, y: 0 });
    expect(tableToScreen({ x: 10, y: 20 }, screen, screen, false)).toEqual({ x: 10, y: 20 });
  });
});

describe('shake detection', () => {
  it('needs three hard jolts within half a second', () => {
    const d = createShakeDetector();
    expect(d.add(0, 0, 1, 0)).toBe(false);
    expect(d.add(3, 0, 0, 100)).toBe(false);
    expect(d.add(3, 0, 0, 200)).toBe(false);
    expect(d.add(3, 0, 0, 300)).toBe(true);
  });

  it('ignores jolts too far apart, and rests after a shake', () => {
    const d = createShakeDetector();
    expect(d.add(3, 0, 0, 0)).toBe(false);
    expect(d.add(3, 0, 0, 600)).toBe(false);
    expect(d.add(3, 0, 0, 1200)).toBe(false);
    expect(d.add(3, 0, 0, 1250)).toBe(false);
    expect(d.add(3, 0, 0, 1300)).toBe(true);
    expect(d.add(3, 0, 0, 1400)).toBe(false);
    expect(d.add(3, 0, 0, 1500)).toBe(false);
    expect(d.add(3, 0, 0, 1600)).toBe(false);
    const later = 1300 + SHAKE_COOLDOWN_MS;
    d.add(3, 0, 0, later);
    d.add(3, 0, 0, later + 50);
    expect(d.add(3, 0, 0, later + 100)).toBe(true);
  });
});

describe('table overlays', () => {
  it('knows when something sits over the table', () => {
    const closed = tableUiStore.getState();
    expect(isAnythingOpen(closed)).toBe(false);
    expect(isAnythingOpen({ ...closed, wheelOpen: true })).toBe(true);
    expect(isAnythingOpen({ ...closed, roulette: { ...IDLE_ROULETTE, phase: 'spinning' } })).toBe(
      true,
    );
  });

  it('tells each seat its roulette state', () => {
    const r = {
      phase: 'quip' as const,
      quips: { 1: 'Bad roll. You go last.' },
      quipShownAtOnce: {},
    };
    expect(rouletteSeatView(r, 1)).toEqual({
      pulsing: false,
      quip: 'Bad roll. You go last.',
      quipShownAtOnce: false,
      winner: false,
    });
    expect(rouletteSeatView({ ...r, phase: 'spinning', pulseSeat: 0 }, 0).pulsing).toBe(true);
    expect(rouletteSeatView({ ...IDLE_ROULETTE, phase: 'winner', winnerSeat: 2 }, 2).winner).toBe(
      true,
    );
  });
});
