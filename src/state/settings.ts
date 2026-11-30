/**
 * App settings: names, defaults, checks and saving. Ported from `AppSettings.swift`.
 * Quip lists live in `quipsStore.ts`.
 */
import { clampCountdownSeconds } from '../rules/clock';
import { resolveLayoutStyle, type TableLayoutStyle } from '../rules/layout';
import { KEYS } from '../storage/keys';
import { readJson, writeJson, type KeyValueStore } from '../storage/kv';

export const LONG_PRESS_STEPS = [5, 10, 20] as const;
export const SHAKE_DICE_SIDES = [6, 20] as const;
export const PACE_NUDGE_MINUTES = { min: 1, max: 120 } as const;

export type Settings = {
  distractionFree: boolean;
  /** Reaching 0 life knocks a player out without asking "Did you Die?". */
  autoDeath: boolean;
  /** true = hold counts by one and speeds up; false = jumps by `longPressStep`. */
  longPressSpeedCount: boolean;
  longPressStep: number;
  shakeDiceEnabled: boolean;
  shakeDiceSides: number;
  paceNudgeEnabled: boolean;
  paceNudgeMinutes: number;
  hubWheelLongPressEnabled: boolean;
  hubWheelShowDice: boolean;
  hubWheelShowPaceMessage: boolean;
  hubWheelShowResetLife: boolean;
  hubWheelShowCountdown: boolean;
  hubWheelShowStartingPlayer: boolean;
  hubWheelCountdownSeconds: number;
  allowNSFWQuips: boolean;
  seatSwipeHintHasShown: boolean;
  /** Shows Developer Settings. Unlocked by tapping the version in Settings 5 times. */
  devModeEnabled: boolean;
  /** Keeps the top of the table clear of the Dynamic Island (set in New Game Setup). */
  avoidDynamicIsland: boolean;
  /** With Avoid Dynamic Island on: game time on either side of the island. */
  topGameClock: boolean;
  /** Table layout chosen per player count ("4" -> "splitBands"). Missing counts use Classic. */
  tableLayoutStyles: Partial<Record<string, TableLayoutStyle>>;
};

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  distractionFree: false,
  autoDeath: true,
  longPressSpeedCount: true,
  longPressStep: 5,
  shakeDiceEnabled: true,
  shakeDiceSides: 6,
  paceNudgeEnabled: true,
  paceNudgeMinutes: 15,
  hubWheelLongPressEnabled: true,
  hubWheelShowDice: true,
  hubWheelShowPaceMessage: true,
  hubWheelShowResetLife: true,
  hubWheelShowCountdown: true,
  hubWheelShowStartingPlayer: true,
  hubWheelCountdownSeconds: 90,
  allowNSFWQuips: false,
  seatSwipeHintHasShown: false,
  devModeEnabled: false,
  avoidDynamicIsland: false,
  topGameClock: false,
  tableLayoutStyles: {},
};

const WHEEL_SHORTCUTS = [
  'hubWheelShowDice',
  'hubWheelShowPaceMessage',
  'hubWheelShowResetLife',
  'hubWheelShowCountdown',
  'hubWheelShowStartingPlayer',
] as const satisfies readonly (keyof Settings)[];

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function oneOf(n: number, allowed: readonly number[], fallback: number): number {
  return allowed.includes(n) ? n : fallback;
}

/** Applies the value checks: allowed steps and sides, clamped minutes and seconds, wheel rules. */
export function normalizeSettings(s: Settings): Settings {
  const out: Settings = {
    ...s,
    longPressStep: oneOf(s.longPressStep, LONG_PRESS_STEPS, DEFAULT_SETTINGS.longPressStep),
    shakeDiceSides: oneOf(s.shakeDiceSides, SHAKE_DICE_SIDES, DEFAULT_SETTINGS.shakeDiceSides),
    paceNudgeMinutes: clamp(
      Math.round(s.paceNudgeMinutes),
      PACE_NUDGE_MINUTES.min,
      PACE_NUDGE_MINUTES.max,
    ),
    // 10 s to 15 min. Swift capped at 10 min while offering 15m (see rules/clock.ts).
    hubWheelCountdownSeconds: clampCountdownSeconds(s.hubWheelCountdownSeconds),
  };
  if (!out.hubWheelLongPressEnabled) for (const k of WHEEL_SHORTCUTS) out[k] = false;
  return out;
}

/**
 * The result of changing some settings, with the Swift side effects:
 * turning the shortcut wheel off turns all five shortcuts off; turning it back on
 * while all five are off turns them all on.
 */
export function updateSettings(current: Settings, patch: Partial<Settings>): Settings {
  const next = { ...current, ...patch };
  const wheelTurnedOn = !current.hubWheelLongPressEnabled && next.hubWheelLongPressEnabled;
  if (wheelTurnedOn && WHEEL_SHORTCUTS.every((k) => !next[k])) {
    for (const k of WHEEL_SHORTCUTS) next[k] = true;
  }
  return normalizeSettings(next);
}

export function anyWheelShortcutEnabled(s: Settings): boolean {
  return WHEEL_SHORTCUTS.some((k) => s[k]);
}

/** A shortcut on the hub wheel, in the order they appear (clockwise from the top). */
export type WheelShortcut = 'dice' | 'pace' | 'rematch' | 'timer' | 'goFirst';

const SHORTCUT_SETTING: Record<WheelShortcut, (typeof WHEEL_SHORTCUTS)[number]> = {
  dice: 'hubWheelShowDice',
  pace: 'hubWheelShowPaceMessage',
  rematch: 'hubWheelShowResetLife',
  timer: 'hubWheelShowCountdown',
  goFirst: 'hubWheelShowStartingPlayer',
};

/** The shortcuts turned on, in wheel order: Dice, Pace, Rematch, Timer, Go first. */
export function wheelShortcuts(s: Settings): WheelShortcut[] {
  return (Object.keys(SHORTCUT_SETTING) as WheelShortcut[]).filter((k) => s[SHORTCUT_SETTING[k]]);
}

/** Holding the hub opens the wheel only when the wheel is on and has something to show. */
export function isWheelAvailable(s: Settings): boolean {
  return s.hubWheelLongPressEnabled && anyWheelShortcutEnabled(s);
}

function readBool(kv: KeyValueStore, key: string, fallback: boolean): boolean {
  const v = readJson(kv, key);
  return typeof v === 'boolean' ? v : fallback;
}

function readInt(kv: KeyValueStore, key: string, fallback: number): number {
  const v = readJson(kv, key);
  return typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
}

/** Settings saved as one plain true/false or number each. */
type ScalarField = Exclude<keyof Settings, 'tableLayoutStyles'>;

const FIELD_KEYS: { [K in ScalarField]: string } = {
  distractionFree: KEYS.distractionFree,
  autoDeath: KEYS.autoDeath,
  longPressSpeedCount: KEYS.longPressSpeedCount,
  longPressStep: KEYS.longPressStep,
  shakeDiceEnabled: KEYS.shakeDiceEnabled,
  shakeDiceSides: KEYS.shakeDiceSides,
  paceNudgeEnabled: KEYS.paceNudgeEnabled,
  paceNudgeMinutes: KEYS.paceNudgeMinutes,
  hubWheelLongPressEnabled: KEYS.hubWheelLongPressEnabled,
  hubWheelShowDice: KEYS.hubWheelShowDice,
  hubWheelShowPaceMessage: KEYS.hubWheelShowPaceMessage,
  hubWheelShowResetLife: KEYS.hubWheelShowResetLife,
  hubWheelShowCountdown: KEYS.hubWheelShowCountdown,
  hubWheelShowStartingPlayer: KEYS.hubWheelShowStartingPlayer,
  hubWheelCountdownSeconds: KEYS.hubWheelCountdownSeconds,
  allowNSFWQuips: KEYS.allowNSFWQuips,
  seatSwipeHintHasShown: KEYS.seatSwipeHintHasShown,
  devModeEnabled: KEYS.devModeEnabled,
  avoidDynamicIsland: KEYS.avoidDynamicIsland,
  topGameClock: KEYS.topGameClock,
};

/** Reads every setting, using the default for anything missing or damaged. */
export function loadSettings(kv: KeyValueStore): Settings {
  const out = { ...DEFAULT_SETTINGS } as Settings;
  for (const field of Object.keys(FIELD_KEYS) as ScalarField[]) {
    const fallback = DEFAULT_SETTINGS[field];
    (out as Record<ScalarField, boolean | number>)[field] =
      typeof fallback === 'boolean'
        ? readBool(kv, FIELD_KEYS[field], fallback)
        : readInt(kv, FIELD_KEYS[field], fallback);
  }
  out.tableLayoutStyles = readLayoutStyles(kv);
  return normalizeSettings(out);
}

/** Saves the settings that differ from `previous` (all of them when there is none). */
export function saveSettings(kv: KeyValueStore, next: Settings, previous?: Settings): void {
  for (const field of Object.keys(FIELD_KEYS) as ScalarField[]) {
    if (previous && previous[field] === next[field]) continue;
    writeJson(kv, FIELD_KEYS[field], next[field]);
  }
  if (!previous || previous.tableLayoutStyles !== next.tableLayoutStyles) {
    writeJson(kv, KEYS.tableLayoutStyleByPlayerCount, next.tableLayoutStyles);
  }
}

// ---- Table layouts ----

/**
 * Saved as a JSON object keyed by player count, e.g. {"4":"splitBands"}. (The Swift app
 * encoded its [Int: String] dictionary differently; we are not importing iPhone data, decision 1.)
 */
function readLayoutStyles(kv: KeyValueStore): Settings['tableLayoutStyles'] {
  const raw = readJson(kv, KEYS.tableLayoutStyleByPlayerCount);
  const out: Settings['tableLayoutStyles'] = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [count, style] of Object.entries(raw as Record<string, unknown>)) {
    const n = Number(count);
    if (!Number.isInteger(n) || typeof style !== 'string') continue;
    out[String(n)] = resolveLayoutStyle(n, style);
  }
  return out;
}

/** The layout style for a player count (Classic unless another offered style was picked). */
export function layoutStyleFor(s: Settings, playerCount: number): TableLayoutStyle {
  return resolveLayoutStyle(playerCount, s.tableLayoutStyles[String(playerCount)]);
}

/** Patch that picks a layout for one player count. A style that count does not offer saves Classic. */
export function layoutStylePatch(
  s: Settings,
  playerCount: number,
  style: TableLayoutStyle,
): Partial<Settings> {
  return {
    tableLayoutStyles: {
      ...s.tableLayoutStyles,
      [String(playerCount)]: resolveLayoutStyle(playerCount, style),
    },
  };
}
