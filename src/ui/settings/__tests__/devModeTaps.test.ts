import {
  countTap,
  DEV_MODE_TAP_GAP_MS,
  NO_TAPS,
  togglesDevMode,
  type TapCount,
} from '../devModeTaps';

function tapAt(times: number[]): TapCount {
  return times.reduce(countTap, NO_TAPS);
}

describe('hidden Dev Mode taps', () => {
  it('unlocks on the fifth quick tap, not before', () => {
    expect(togglesDevMode(tapAt([0, 200, 400, 600]))).toBe(false);
    expect(togglesDevMode(tapAt([0, 200, 400, 600, 800]))).toBe(true);
  });

  it('starts over after a pause', () => {
    const taps = tapAt([0, 200, 400, 600, 600 + DEV_MODE_TAP_GAP_MS + 1]);
    expect(taps.count).toBe(1);
    expect(togglesDevMode(taps)).toBe(false);
  });

  it('counts a tap exactly at the gap limit as part of the run', () => {
    expect(tapAt([0, DEV_MODE_TAP_GAP_MS]).count).toBe(2);
  });
});
