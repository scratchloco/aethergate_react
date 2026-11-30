import {
  isPaceNudgeDue,
  PACE_QUIPS,
  GO_LAST_QUIPS,
  quipPool,
  ROULETTE_MAX_STEP_MS,
  ROULETTE_MIN_LAPS,
  rouletteRing,
  rouletteSeatOrder,
  spinPlan,
  TABLE_LAYOUT_STYLES,
  tableLayout,
} from '..';

describe('go-first roulette order', () => {
  it('runs the far row left to right, then the near rows right to left', () => {
    // 4 players, Classic: seats 0 1 on the far side, 2 3 on the near side.
    expect(rouletteSeatOrder(tableLayout('classic', 4))).toEqual([0, 1, 3, 2]);
  });

  it('covers every seat once in every layout', () => {
    const styles = TABLE_LAYOUT_STYLES;
    for (let n = 2; n <= 6; n++) {
      for (const style of styles) {
        const order = rouletteSeatOrder(tableLayout(style, n));
        expect([...order].sort()).toEqual(Array.from({ length: n }, (_, i) => i));
      }
    }
  });

  it('column layouts run each column top seat left to right, then back along the bottom', () => {
    expect(rouletteSeatOrder(tableLayout('pinwheel', 4))).toEqual([0, 1, 3, 2]);
    expect(rouletteSeatOrder(tableLayout('twoTwoOne', 5))).toEqual([0, 2, 4, 3, 1]);
    expect(rouletteSeatOrder(tableLayout('oneOneOne', 3))).toEqual([0, 1, 2]);
  });

  it('leaves out seats already out of the draw', () => {
    expect(rouletteRing(tableLayout('classic', 4), new Set([0, 2, 3]))).toEqual([0, 3, 2]);
  });
});

describe('roulette spin', () => {
  const ring = [0, 1, 3, 2];

  it('runs at least two laps and lands on the loser', () => {
    for (let start = 0; start < ring.length; start++) {
      for (const loser of ring) {
        const plan = spinPlan(ring, start, loser);
        expect(plan.length).toBeGreaterThan(ROULETTE_MIN_LAPS * ring.length);
        expect(plan.length).toBeLessThanOrEqual((ROULETTE_MIN_LAPS + 1) * ring.length);
        expect(plan[plan.length - 1]).toEqual({ seatIndex: loser, waitMs: 0 });
      }
    }
  });

  it('moves one seat along the ring each step', () => {
    const plan = spinPlan(ring, 0, 3);
    plan.forEach((step, i) => expect(step.seatIndex).toBe(ring[(i + 1) % ring.length]));
  });

  it('slows from 70 ms by 1.14x, never past 400 ms', () => {
    const waits = spinPlan([0, 1, 2, 3, 4, 5], 0, 5)
      .slice(0, -1)
      .map((s) => s.waitMs);
    expect(waits[0]).toBe(70);
    expect(waits[1]).toBe(80);
    for (let i = 1; i < waits.length; i++) expect(waits[i]).toBeGreaterThanOrEqual(waits[i - 1]);
    expect(Math.max(...waits)).toBeLessThanOrEqual(ROULETTE_MAX_STEP_MS);
  });

  it('gives nothing for a seat not in the ring', () => {
    expect(spinPlan(ring, 0, 9)).toEqual([]);
  });
});

describe('pace nudge', () => {
  it('is due once the table has been quiet for the set minutes', () => {
    const start = 1_000_000;
    expect(isPaceNudgeDue(start, start + 14 * 60_000, 15)).toBe(false);
    expect(isPaceNudgeDue(start, start + 15 * 60_000, 15)).toBe(true);
  });
});

describe('pace and go-last quips', () => {
  it('ship only safe lines (NSFW lines were deleted before the store release)', () => {
    expect(quipPool(PACE_QUIPS, false)).toHaveLength(14);
    expect(PACE_QUIPS).toHaveLength(14);
    expect(quipPool(GO_LAST_QUIPS, false)).toHaveLength(20);
    expect(GO_LAST_QUIPS).toHaveLength(20);
  });
});
