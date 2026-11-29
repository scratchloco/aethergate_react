/**
 * Poison (toxic) counters, edited on a seat's own options grid. Ported from `GameState.swift`.
 * Poison never changes life.
 */
import { produce } from 'immer';

import {
  captureSnapshot,
  clearToxicModeState,
  clearCommanderModeState,
  dismissSeatOptions,
  hideReorderHandles,
  inRange,
  markActivity,
  notePossibleMatchEnd,
  refreshDeathConfirmationValidity,
  setPendingDeath,
} from './internal';
import { PLAYER_POISON_LETHAL, poisonLethal } from './teams';
import type { GameState, RulesEnv } from './types';

/** Poison counters that knock a player out (Two-Headed Giant teams: `TEAM_POISON_LETHAL`). */
export const POISON_LETHAL = PLAYER_POISON_LETHAL;

export function openToxicDraft(s: GameState, seatIndex: number): void {
  if (!inRange(s, seatIndex)) return;
  clearCommanderModeState(s);
  dismissSeatOptions(s);
  s.toxicModeSeatIndex = seatIndex;
  s.toxicDraft = Math.max(0, s.players[seatIndex].toxicPoison);
}

/** Applies the open poison draft (if any) and closes the mode. */
export function confirmToxicDraft(s: GameState, env: RulesEnv): void {
  const t = s.toxicModeSeatIndex;
  if (!inRange(s, t)) return;
  const pre = captureSnapshot(s);
  const p = s.players[t];
  const old = p.toxicPoison;
  const next = Math.max(0, s.toxicDraft);
  if (next !== old) {
    hideReorderHandles(s);
    markActivity(s, env);
  }
  p.toxicPoison = next;
  // Lethal poison (10, or 15 for a Two-Headed Giant team) always asks "Did you Die?",
  // whatever Auto-death says.
  if (next >= poisonLethal(s)) setPendingDeath(s, t, pre);
  clearToxicModeState(s);
  refreshDeathConfirmationValidity(s, t);
  notePossibleMatchEnd(s, env);
}

/** Opens the poison editor on a seat. Discards an open commander damage draft. */
export function openToxicMode(state: GameState, seatIndex: number): GameState {
  return produce(state, (s) => openToxicDraft(s, seatIndex));
}

/** Changes the poison draft; never below 0. */
export function adjustToxicDraft(state: GameState, delta: number): GameState {
  return produce(state, (s) => {
    if (s.toxicModeSeatIndex === undefined) return;
    s.toxicDraft = Math.max(0, s.toxicDraft + delta);
  });
}

/** Saves the drafted poison count. 10 or more asks "Did you Die?". */
export function confirmToxic(state: GameState, env: RulesEnv): GameState {
  return produce(state, (s) => confirmToxicDraft(s, env));
}

/** Closes the poison editor without saving. */
export function cancelToxicMode(state: GameState): GameState {
  return produce(state, (s) => clearToxicModeState(s));
}
