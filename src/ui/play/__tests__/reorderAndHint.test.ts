import { seatFrames, supportedLayoutStyles, tableLayout } from '../../../rules';
import { dropTarget, screenMoveToTable } from '../reorderGeometry';
import {
  HINT_DROP_MS,
  HINT_HUB_PULSE_MS,
  HINT_NEXT_SEAT_MS,
  HINT_PEEK_MS,
  HINT_PREVIEW_MS,
  HINT_PREVIEW_REDUCED_MS,
  HINT_START_DELAY_MS,
  hintDecision,
  playHint,
} from '../swipeHint';
import { tableSize } from '../geometry';
import { screenToTable, tableToScreen } from '../wheelGeometry';

describe('seat frames', () => {
  it('match the flex layout: equal rows, gutters between seats', () => {
    const frames = seatFrames(tableLayout('classic', 4), 804, 404, 4);
    expect(frames).toEqual([
      { playerIndex: 0, x: 0, y: 0, width: 400, height: 200 },
      { playerIndex: 1, x: 404, y: 0, width: 400, height: 200 },
      { playerIndex: 2, x: 0, y: 204, width: 400, height: 200 },
      { playerIndex: 3, x: 404, y: 204, width: 400, height: 200 },
    ]);
  });

  it('cover every seat once in all 15 layouts, inside the table', () => {
    let layouts = 0;
    for (let n = 2; n <= 6; n++) {
      for (const style of supportedLayoutStyles(n)) {
        layouts++;
        const frames = seatFrames(tableLayout(style, n), 852, 393, 4);
        expect(frames.map((f) => f.playerIndex).sort()).toEqual(
          Array.from({ length: n }, (_, i) => i),
        );
        for (const f of frames) {
          expect(f.x).toBeGreaterThanOrEqual(0);
          expect(f.x + f.width).toBeLessThanOrEqual(852.0001);
          expect(f.y + f.height).toBeLessThanOrEqual(393.0001);
        }
      }
    }
    expect(layouts).toBe(15);
  });
});

describe('seat reorder on a turned table', () => {
  const table = { width: 852, height: 393 };
  const screen = { width: 393, height: 852 };

  it('screenToTable undoes tableToScreen', () => {
    for (const p of [
      { x: 0, y: 0 },
      { x: 100, y: 300 },
      { x: 852, y: 393 },
    ]) {
      const back = screenToTable(tableToScreen(p, table, screen, true), table, screen, true);
      expect(back.x).toBeCloseTo(p.x);
      expect(back.y).toBeCloseTo(p.y);
    }
  });

  it('turns a finger move on the portrait screen into a move along the table', () => {
    // Moving down the portrait screen moves right along the sideways table.
    const down = screenMoveToTable(0, 50, true);
    expect(down.x).toBeCloseTo(50);
    expect(down.y).toBeCloseTo(0);
    expect(screenMoveToTable(10, 20, false)).toEqual({ x: 10, y: 20 });
  });

  it('finds the seat under the finger, never the dragged one', () => {
    const geometry = {
      frames: seatFrames(tableLayout('classic', 4), table.width, table.height, 4),
      table,
      screen,
      offsetY: 0,
      rotated: true,
      flipped: false,
    };
    const center = (i: number) => {
      const f = geometry.frames[i];
      return tableToScreen({ x: f.x + f.width / 2, y: f.y + f.height / 2 }, table, screen, true);
    };
    const over3 = center(3);
    expect(dropTarget(geometry, over3.x, over3.y, 0)).toBe(3);
    const over0 = center(0);
    expect(dropTarget(geometry, over0.x, over0.y, 0)).toBe(-1);
  });

  it('finds the seat when Avoid Dynamic Island moves the table down', () => {
    // iPhone 15 with a 59 pt island inset: the table fills the screen below 59.
    const placed = tableSize(390, 844, 59);
    const t = { width: placed.width, height: placed.height };
    const geometry = {
      frames: seatFrames(tableLayout('classic', 4), t.width, t.height, 4),
      table: t,
      screen: placed.area,
      offsetY: placed.offsetY,
      rotated: true,
      flipped: false,
    };
    for (const f of geometry.frames) {
      const p = tableToScreen(
        { x: f.x + f.width / 2, y: f.y + f.height / 2 },
        t,
        placed.area,
        true,
      );
      const source = f.playerIndex === 0 ? 1 : 0;
      expect(dropTarget(geometry, p.x, p.y + placed.offsetY, source)).toBe(f.playerIndex);
    }
  });
});

describe('first-time swipe hint', () => {
  const base = {
    hasShown: false,
    replayPending: false,
    distractionFree: false,
    alreadyRanThisGame: false,
    seatBusy: false,
  };

  it('runs once per install, again only when Help queues a replay', () => {
    expect(hintDecision(base)).toBe('run');
    expect(hintDecision({ ...base, hasShown: true })).toBe('wait');
    expect(hintDecision({ ...base, hasShown: true, replayPending: true })).toBe('run');
    expect(hintDecision({ ...base, alreadyRanThisGame: true })).toBe('wait');
    expect(hintDecision({ ...base, alreadyRanThisGame: true, replayPending: true })).toBe('run');
  });

  it('waits for an open edit, and is skipped in distraction free', () => {
    expect(hintDecision({ ...base, seatBusy: true })).toBe('wait');
    expect(hintDecision({ ...base, distractionFree: true })).toBe('skip');
  });

  function record(playerCount: number, reduceMotion: boolean, wheel: boolean) {
    const log: string[] = [];
    let taps = 0;
    const run = playHint(
      {
        set: (p) => log.push(JSON.stringify(p)),
        wait: async (ms) => {
          log.push(`wait ${ms}`);
          return true;
        },
        tap: () => taps++,
      },
      playerCount,
      reduceMotion,
      wheel,
    );
    return run.then((done) => ({ log, taps, done }));
  }

  it('peeks each seat in turn, then pulses the hub and previews the wheel', async () => {
    const { log, taps, done } = await record(2, false, true);
    expect(done).toBe(true);
    expect(taps).toBe(2);
    expect(log.slice(0, 9)).toEqual([
      `wait ${HINT_START_DELAY_MS}`,
      '{"peekSeat":0}',
      `wait ${HINT_PEEK_MS}`,
      '{}',
      `wait ${HINT_DROP_MS}`,
      `wait ${HINT_NEXT_SEAT_MS}`,
      '{"peekSeat":1}',
      `wait ${HINT_PEEK_MS}`,
      '{}',
    ]);
    expect(log).toContain('{"hubPulsing":true}');
    expect(log).toContain(`wait ${HINT_HUB_PULSE_MS}`);
    expect(log).toContain('{"wheelPreview":true}');
    expect(log).toContain(`wait ${HINT_PREVIEW_MS}`);
  });

  it('with Reduce Motion only shows the wheel preview, for 1.4 s', async () => {
    const { log } = await record(4, true, true);
    expect(log.some((l) => l.includes('peekSeat'))).toBe(false);
    expect(log).not.toContain('{"hubPulsing":true}');
    expect(log).toContain(`wait ${HINT_PREVIEW_REDUCED_MS}`);
  });

  it('skips the hub part when the shortcut wheel is off', async () => {
    const { log } = await record(3, false, false);
    expect(log).not.toContain('{"wheelPreview":true}');
    expect(log).not.toContain('{"hubPulsing":true}');
  });
});
