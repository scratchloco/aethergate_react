/**
 * Poison (toxic) counters, edited on a seat's own options grid. Ported from `GameState.swift`.
 * Unlike Swift, each seat has its own draft, so several players can add poison at once.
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

/** Seats with a poison draft open, lowest first. */
export function toxicSeatIndices(s: Pick<GameState, 'toxicDrafts'>): number[] {
  return Object.keys(s.toxicDrafts)
    .map(Number)
    .sort((a, b) => a - b);
}

/** Some seat has its poison editor open. */
export function isToxicModeOpen(s: Pick<GameState, 'toxicDrafts'>): boolean {
  return Object.keys(s.toxicDrafts).length > 0;
}

/**
 * Starts the poison editor on one seat and closes that seat's options grid. Other seats keep their
 * grids and their own poison drafts, so several players can add poison at once.
 */
export function openToxicDraft(s: GameState, seatIndex: number): void {
  if (!inRange(s, seatIndex)) return;
  clearCommanderModeState(s);
  dismissSeatOptions(s, seatIndex);
  s.toxicDrafts[seatIndex] = Math.max(0, s.players[seatIndex].toxicPoison);
}

/** Applies one seat's open poison draft and closes its editor. */
function confirmSeatToxicDraft(s: GameState, t: number, env: RulesEnv): void {
  const draft = s.toxicDrafts[t];
  clearToxicModeState(s, t);
  if (draft === undefined || !inRange(s, t)) return;
  const pre = captureSnapshot(s);
  const p = s.players[t];
  const old = p.toxicPoison;
  const next = Math.max(0, draft);
  if (next !== old) {
    hideReorderHandles(s);
    markActivity(s, env);
  }
  p.toxicPoison = next;
  // Lethal poison (10, or 15 for a Two-Headed Giant team) always asks "Did you Die?",
  // whatever Auto-death says.
  if (next >= poisonLethal(s)) setPendingDeath(s, t, pre);
  refreshDeathConfirmationValidity(s, t);
  notePossibleMatchEnd(s, env);
}

/** Applies the open poison draft on one seat, or on every seat when `seatIndex` is left out. */
export function confirmToxicDraft(s: GameState, env: RulesEnv, seatIndex?: number): void {
  const seats = seatIndex === undefined ? toxicSeatIndices(s) : [seatIndex];
  for (const t of seats) confirmSeatToxicDraft(s, t, env);
}

/** Opens the poison editor on a seat. Discards an open commander damage draft. */
export function openToxicMode(state: GameState, seatIndex: number): GameState {
  return produce(state, (s) => openToxicDraft(s, seatIndex));
}

/** Changes one seat's poison draft; never below 0. */
export function adjustToxicDraft(state: GameState, seatIndex: number, delta: number): GameState {
  return produce(state, (s) => {
    const draft = s.toxicDrafts[seatIndex];
    if (draft === undefined) return;
    s.toxicDrafts[seatIndex] = Math.max(0, draft + delta);
  });
}

/** Saves the drafted poison count on one seat, or on every seat when `seatIndex` is left out. 10 or more asks "Did you Die?". */
export function confirmToxic(state: GameState, env: RulesEnv, seatIndex?: number): GameState {
  return produce(state, (s) => confirmToxicDraft(s, env, seatIndex));
}

/** Closes the poison editor on every seat without saving. */
export function cancelToxicMode(state: GameState): GameState {
  return produce(state, (s) => clearToxicModeState(s));
}
