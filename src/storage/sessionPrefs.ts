/** Small launch-screen memories. Ported from `SessionPreferences` in `PlayerProfileModels.swift`. */
import { DEFAULT_STARTING_LIFE, MAX_PLAYERS, MIN_PLAYERS } from '../rules';
import { KEYS } from './keys';
import { readJson, writeJson, type KeyValueStore } from './kv';

export function getLastPodId(kv: KeyValueStore): string | undefined {
  const v = readJson(kv, KEYS.lastPodGroupId);
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

export function setLastPodId(kv: KeyValueStore, id: string | undefined): void {
  writeJson(kv, KEYS.lastPodGroupId, id);
}

/** Legacy "open New Game setup on the launch screen" flag. Return Home clears it. */
export function getForceConfigureNewGame(kv: KeyValueStore): {
  enabled: boolean;
  playerCount?: number;
} {
  const enabled = readJson(kv, KEYS.forceConfigureNewGame) === true;
  const count = readJson(kv, KEYS.forceConfigureNewGamePlayerCount);
  return {
    enabled,
    playerCount: typeof count === 'number' && count > 0 ? count : undefined,
  };
}

export function setForceConfigureNewGame(
  kv: KeyValueStore,
  enabled: boolean,
  playerCount?: number,
): void {
  writeJson(kv, KEYS.forceConfigureNewGame, enabled);
  writeJson(kv, KEYS.forceConfigureNewGamePlayerCount, playerCount);
}

/** Kept from 0.1.0 with no screen for now: last quick game size and life (4 and 40 by default). */
export function getQuickGamePrefs(kv: KeyValueStore): {
  playerCount: number;
  startingLife: number;
} {
  const count = readJson(kv, KEYS.quickGamePlayerCount);
  const life = readJson(kv, KEYS.quickGameStartingLife);
  return {
    playerCount:
      typeof count === 'number' && count >= MIN_PLAYERS && count <= MAX_PLAYERS ? count : 4,
    startingLife: typeof life === 'number' && life > 0 ? life : DEFAULT_STARTING_LIFE,
  };
}

export function setQuickGamePrefs(
  kv: KeyValueStore,
  prefs: { playerCount: number; startingLife: number },
): void {
  writeJson(
    kv,
    KEYS.quickGamePlayerCount,
    Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, prefs.playerCount)),
  );
  writeJson(kv, KEYS.quickGameStartingLife, Math.max(1, prefs.startingLife));
}
