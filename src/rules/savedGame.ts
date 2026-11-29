/**
 * Saving the game in progress so it survives the app being closed (blueprint decision 3),
 * and reading it back for "Resume Game". Storage itself is in `state/gameStore.ts`;
 * this is the format and its checks.
 */
import { standingSides } from './elimination';
import { MAX_PLAYERS, MIN_PLAYERS } from './game';
import type { GameState } from './types';

export const SAVED_GAME_VERSION = 1;

type SavedGameFile = { version: number; game: GameState };

/** Turns the table into text for storage. Open editors are dropped, so settle them first if their drafts matter. */
export function serializeGame(state: GameState): string {
  const file: SavedGameFile = { version: SAVED_GAME_VERSION, game: withoutTransientUi(state) };
  return JSON.stringify(file);
}

/** Reads a saved table back. Returns `undefined` for missing, damaged or unknown-version data. */
export function restoreGame(text: string | null | undefined): GameState | undefined {
  if (!text) return undefined;
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!isRecord(file) || file.version !== SAVED_GAME_VERSION || !looksLikeGame(file.game)) {
    return undefined;
  }
  return withoutTransientUi(file.game);
}

/** A saved game is worth offering as "Resume Game" while two or more players (or teams) are still standing. */
export function isResumable(state: GameState): boolean {
  return standingSides(state).length >= 2;
}

function withoutTransientUi(state: GameState): GameState {
  return {
    ...state,
    expandedSeatOptionsIndex: undefined,
    commanderDamageMode: undefined,
    draftBySourceIndex: {},
    draftByTargetIndex: {},
    toxicModeSeatIndex: undefined,
    toxicDraft: 0,
    seatSwapFlashIndices: [],
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function looksLikeGame(v: unknown): v is GameState {
  if (!isRecord(v)) return false;
  const { players } = v;
  if (!Array.isArray(players) || players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    return false;
  }
  const playersOk = players.every(
    (p) =>
      isRecord(p) &&
      typeof p.id === 'string' &&
      typeof p.name === 'string' &&
      typeof p.currentLife === 'number' &&
      typeof p.startingLife === 'number' &&
      typeof p.toxicPoison === 'number',
  );
  return (
    playersOk &&
    typeof v.sessionId === 'string' &&
    typeof v.matchStartedAt === 'number' &&
    Array.isArray(v.eliminationOrder) &&
    isRecord(v.commanderDamage) &&
    isRecord(v.reviveSnapshots) &&
    isRecord(v.pendingDeathSnapshots) &&
    isRecord(v.deathQuips)
  );
}
