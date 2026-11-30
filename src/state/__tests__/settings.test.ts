import { KEYS } from '../../storage/keys';
import { createMemoryKv } from '../../storage/kv';
import {
  DEFAULT_SETTINGS,
  layoutStyleFor,
  layoutStylePatch,
  loadSettings,
  saveSettings,
  updateSettings,
} from '../settings';

describe('settings', () => {
  it('uses the Swift defaults when nothing is saved', () => {
    const s = loadSettings(createMemoryKv());
    expect(s).toEqual(DEFAULT_SETTINGS);
    expect(s.autoDeath).toBe(true);
    expect(s.longPressSpeedCount).toBe(true);
    expect(s.hubWheelCountdownSeconds).toBe(90);
  });

  it('saves under the Swift key names and reads them back', () => {
    const kv = createMemoryKv();
    const next = updateSettings(DEFAULT_SETTINGS, { longPressStep: 20, distractionFree: true });
    saveSettings(kv, next, DEFAULT_SETTINGS);
    expect(kv.dump()).toEqual({ [KEYS.longPressStep]: '20', [KEYS.distractionFree]: 'true' });
    expect(loadSettings(kv)).toEqual(next);
  });

  it('keeps hidden Dev Mode off until unlocked, then remembers it', () => {
    const kv = createMemoryKv();
    expect(loadSettings(kv).devModeEnabled).toBe(false);
    saveSettings(kv, updateSettings(DEFAULT_SETTINGS, { devModeEnabled: true }), DEFAULT_SETTINGS);
    expect(kv.dump()).toEqual({ [KEYS.devModeEnabled]: 'true' });
    expect(loadSettings(kv).devModeEnabled).toBe(true);
  });

  it('ignores damaged or wrong-type values', () => {
    const kv = createMemoryKv({
      [KEYS.autoDeath]: 'not json',
      [KEYS.paceNudgeMinutes]: '"ten"',
      [KEYS.shakeDiceEnabled]: '0',
    });
    const s = loadSettings(kv);
    expect(s.autoDeath).toBe(true);
    expect(s.paceNudgeMinutes).toBe(15);
    expect(s.shakeDiceEnabled).toBe(true);
  });

  it('resets a saved jump of 15 (removed in step 13) to 5', () => {
    const kv = createMemoryKv({ [KEYS.longPressStep]: '15' });
    expect(loadSettings(kv).longPressStep).toBe(5);
  });

  it('keeps numbers to their allowed values', () => {
    const s = updateSettings(DEFAULT_SETTINGS, {
      longPressStep: 7,
      shakeDiceSides: 12,
      paceNudgeMinutes: 500,
      hubWheelCountdownSeconds: 3,
    });
    expect(s.longPressStep).toBe(5);
    expect(s.shakeDiceSides).toBe(6);
    expect(s.paceNudgeMinutes).toBe(120);
    expect(s.hubWheelCountdownSeconds).toBe(10);
    expect(updateSettings(DEFAULT_SETTINGS, { shakeDiceSides: 20 }).shakeDiceSides).toBe(20);
    expect(updateSettings(DEFAULT_SETTINGS, { paceNudgeMinutes: 0 }).paceNudgeMinutes).toBe(1);
    // The 15m timer option saves as 15 minutes (Swift quietly capped it at 10).
    expect(
      updateSettings(DEFAULT_SETTINGS, { hubWheelCountdownSeconds: 900 }).hubWheelCountdownSeconds,
    ).toBe(900);
    expect(
      updateSettings(DEFAULT_SETTINGS, { hubWheelCountdownSeconds: 1200 }).hubWheelCountdownSeconds,
    ).toBe(900);
  });

  it('turning the shortcut wheel off turns every shortcut off', () => {
    const off = updateSettings(DEFAULT_SETTINGS, { hubWheelLongPressEnabled: false });
    expect(off.hubWheelShowDice).toBe(false);
    expect(off.hubWheelShowStartingPlayer).toBe(false);
    // Shortcuts cannot be turned on while the wheel is off.
    expect(updateSettings(off, { hubWheelShowDice: true }).hubWheelShowDice).toBe(false);
  });

  it('turning the wheel back on with every shortcut off turns them all on', () => {
    const off = updateSettings(DEFAULT_SETTINGS, { hubWheelLongPressEnabled: false });
    const on = updateSettings(off, { hubWheelLongPressEnabled: true });
    expect(on.hubWheelShowDice && on.hubWheelShowCountdown && on.hubWheelShowResetLife).toBe(true);
  });

  it('keeps the chosen shortcuts when the wheel stays on', () => {
    const s = updateSettings(DEFAULT_SETTINGS, { hubWheelShowDice: false });
    expect(s.hubWheelShowDice).toBe(false);
    expect(s.hubWheelShowCountdown).toBe(true);
  });

  it('remembers a table layout per player count and reads it back', () => {
    const kv = createMemoryKv();
    const next = updateSettings(
      DEFAULT_SETTINGS,
      layoutStylePatch(DEFAULT_SETTINGS, 4, 'pinwheel'),
    );
    saveSettings(kv, next, DEFAULT_SETTINGS);
    expect(kv.dump()).toEqual({ [KEYS.tableLayoutStyleByPlayerCount]: '{"4":"pinwheel"}' });
    const loaded = loadSettings(kv);
    expect(layoutStyleFor(loaded, 4)).toBe('pinwheel');
    expect(layoutStyleFor(loaded, 5)).toBe('classic');
  });

  it('a layout the player count does not offer becomes Classic', () => {
    const patch = layoutStylePatch(DEFAULT_SETTINGS, 3, 'splitBands');
    expect(patch.tableLayoutStyles).toEqual({ '3': 'classic' });
    const kv = createMemoryKv({
      [KEYS.tableLayoutStyleByPlayerCount]:
        '{"5":"splitBands","6":"onePlusMany","x":"classic","4":7}',
    });
    const s = loadSettings(kv);
    expect(s.tableLayoutStyles).toEqual({ '5': 'classic', '6': 'onePlusMany' });
    expect(
      loadSettings(createMemoryKv({ [KEYS.tableLayoutStyleByPlayerCount]: '[1,2]' }))
        .tableLayoutStyles,
    ).toEqual({});
  });

  it('remembers Avoid Dynamic Island', () => {
    const kv = createMemoryKv();
    const next = updateSettings(DEFAULT_SETTINGS, { avoidDynamicIsland: true });
    saveSettings(kv, next, DEFAULT_SETTINGS);
    expect(loadSettings(kv).avoidDynamicIsland).toBe(true);
    expect(DEFAULT_SETTINGS.avoidDynamicIsland).toBe(false);
  });

  it('remembers game time beside the island', () => {
    const kv = createMemoryKv();
    const next = updateSettings(DEFAULT_SETTINGS, { topGameClock: true });
    saveSettings(kv, next, DEFAULT_SETTINGS);
    expect(loadSettings(kv).topGameClock).toBe(true);
    expect(DEFAULT_SETTINGS.topGameClock).toBe(false);
  });
});
