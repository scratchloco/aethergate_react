import {
  createTapBurst,
  formatTapBurst,
  TAP_BURST_GRACE_MS,
  TAP_BURST_IDLE_MS,
  type TapBurstState,
} from '../tapBurst';

describe('tap burst chip', () => {
  let states: TapBurstState[];
  const last = () => states[states.length - 1];

  beforeEach(() => {
    jest.useFakeTimers();
    states = [];
  });
  afterEach(() => jest.useRealTimers());

  it('adds up taps and shows the running total', () => {
    const burst = createTapBurst((s) => states.push(s));
    burst.record(-1);
    burst.record(-1);
    burst.record(-5);
    expect(last()).toEqual({ net: -7, visible: true });
    expect(formatTapBurst(last().net)).toBe('-7');
    expect(formatTapBurst(3)).toBe('+3');
  });

  it('hides 1.3 s after the last tap but keeps the total for 5 s more', () => {
    const burst = createTapBurst((s) => states.push(s));
    burst.record(1);
    jest.advanceTimersByTime(TAP_BURST_IDLE_MS - 1);
    burst.record(1);
    jest.advanceTimersByTime(TAP_BURST_IDLE_MS - 1);
    expect(last()).toEqual({ net: 2, visible: true });
    jest.advanceTimersByTime(1);
    expect(last()).toEqual({ net: 2, visible: false });

    // A quick resume continues the same burst.
    jest.advanceTimersByTime(TAP_BURST_GRACE_MS - 1);
    burst.record(1);
    expect(last()).toEqual({ net: 3, visible: true });
  });

  it('starts over after the grace time', () => {
    const burst = createTapBurst((s) => states.push(s));
    burst.record(-3);
    jest.advanceTimersByTime(TAP_BURST_IDLE_MS + TAP_BURST_GRACE_MS);
    expect(last()).toEqual({ net: 0, visible: false });
    burst.record(-1);
    expect(last()).toEqual({ net: -1, visible: true });
  });

  it('cancel clears right away, and zero changes are ignored', () => {
    const burst = createTapBurst((s) => states.push(s));
    burst.record(0);
    expect(states).toHaveLength(0);
    burst.record(4);
    burst.cancel();
    expect(last()).toEqual({ net: 0, visible: false });
    const count = states.length;
    jest.advanceTimersByTime(TAP_BURST_IDLE_MS + TAP_BURST_GRACE_MS);
    expect(states).toHaveLength(count);
  });
});
