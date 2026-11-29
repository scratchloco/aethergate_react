/**
 * Commander damage: tracking, the incoming (swipe left/right) and outgoing (swipe down)
 * editors, and applying drafts to life. Ported from `GameState.swift`.
 */
import { produce } from 'immer';

import {
  captureSnapshot,
  clearCommanderModeState,
  clearToxicModeState,
  dismissSeatOptions,
  handleLifeLethalTransition,
  hideReorderHandles,
  inRange,
  markActivity,
  notePossibleMatchEnd,
  refreshDeathConfirmationValidity,
  setPendingDeath,
  settleTeams,
  trackDeathQuipTransition,
} from './internal';
import type { CommanderSlot, GameState, Player, RulesEnv, Slots } from './types';

/** Commander damage from one commander that knocks a player out. */
export const COMMANDER_DAMAGE_LETHAL = 21;

/**
 * A seat with a partner (or one split mid-game from seat options) tracks damage from each of its two
 * commanders separately.
 */
export function hasPartnerCommander(p: Player): boolean {
  return p.partner !== undefined || p.commanderSplit === true;
}

function persistedSlots(state: GameState, sourceId: string, targetId: string): Slots {
  return state.commanderDamage[sourceId]?.[targetId] ?? {};
}

/** Commander damage from `sourceId` to `targetId`, all slots added up. */
export function commanderDamageTotal(state: GameState, sourceId: string, targetId: string): number {
  const slots = persistedSlots(state, sourceId, targetId);
  return (slots[0] ?? 0) + (slots[1] ?? 0);
}

/** Saved commander damage for one slot. */
export function commanderDamageSlot(
  state: GameState,
  sourceId: string,
  targetId: string,
  slot: CommanderSlot,
): number {
  return persistedSlots(state, sourceId, targetId)[slot] ?? 0;
}

/** Draft value shown on `editorIndex` (the source seat in incoming mode, the target seat in outgoing mode). */
export function commanderDamageDraftSlot(
  state: GameState,
  editorIndex: number,
  slot: CommanderSlot,
): number {
  const mode = state.commanderDamageMode;
  if (!mode) return 0;
  const drafts = mode.kind === 'incoming' ? state.draftBySourceIndex : state.draftByTargetIndex;
  return drafts[editorIndex]?.[slot] ?? 0;
}

/** Opening a mode: partner sources get both slots; others fold any old slot 1 into slot 0. */
function draftSlotsForOpening(source: Player, persisted: Slots): Slots {
  if (hasPartnerCommander(source)) {
    return { 0: persisted[0] ?? 0, 1: persisted[1] ?? 0 };
  }
  return { 0: (persisted[0] ?? 0) + (persisted[1] ?? 0) };
}

// ---- Draft-level helpers (used by settleTransientModes in game.ts) ----

export function openIncomingDraft(s: GameState, targetIndex: number): void {
  if (!inRange(s, targetIndex)) return;
  clearToxicModeState(s);
  dismissSeatOptions(s);
  s.commanderDamageMode = { kind: 'incoming', targetIndex };
  s.draftBySourceIndex = {};
  s.draftByTargetIndex = {};
  const targetId = s.players[targetIndex].id;
  s.players.forEach((source, i) => {
    if (i === targetIndex) return;
    s.draftBySourceIndex[i] = draftSlotsForOpening(source, persistedSlots(s, source.id, targetId));
  });
}

export function openOutgoingDraft(s: GameState, sourceIndex: number): void {
  if (!inRange(s, sourceIndex)) return;
  clearToxicModeState(s);
  dismissSeatOptions(s);
  s.commanderDamageMode = { kind: 'outgoing', sourceIndex };
  s.draftBySourceIndex = {};
  s.draftByTargetIndex = {};
  const source = s.players[sourceIndex];
  s.players.forEach((target, i) => {
    if (i === sourceIndex) return;
    s.draftByTargetIndex[i] = draftSlotsForOpening(source, persistedSlots(s, source.id, target.id));
  });
}

function resolvedSlot(source: Player, requested: number): CommanderSlot | undefined {
  if (hasPartnerCommander(source)) {
    return requested === 0 || requested === 1 ? requested : undefined;
  }
  return 0;
}

function adjustDraftInPlace(s: GameState, editorIndex: number, slot: number, delta: number): void {
  const mode = s.commanderDamageMode;
  if (!mode) return;
  if (!inRange(s, editorIndex)) return;
  const focus = mode.kind === 'incoming' ? mode.targetIndex : mode.sourceIndex;
  if (editorIndex === focus) return;
  const source = mode.kind === 'incoming' ? s.players[editorIndex] : s.players[mode.sourceIndex];
  if (!source) return;
  const useSlot = resolvedSlot(source, slot);
  if (useSlot === undefined) return;
  const drafts = mode.kind === 'incoming' ? s.draftBySourceIndex : s.draftByTargetIndex;
  const slots = drafts[editorIndex] ?? { 0: 0 };
  slots[useSlot] = Math.max(0, (slots[useSlot] ?? 0) + delta);
  drafts[editorIndex] = slots;
}

/** Writes one source -> target draft into saved damage and moves the target's life. */
function applyDraftPair(
  s: GameState,
  source: Player,
  targetIndex: number,
  draft: Slots,
  env: RulesEnv,
): { lifeDelta: number; reachedLethal: boolean } {
  const target = s.players[targetIndex];
  const old = persistedSlots(s, source.id, target.id);
  let newSlots: Slots;
  let lifeDelta: number;
  if (hasPartnerCommander(source)) {
    const n0 = Math.max(0, draft[0] ?? old[0] ?? 0);
    const n1 = Math.max(0, draft[1] ?? old[1] ?? 0);
    newSlots = { 0: n0, 1: n1 };
    lifeDelta = n0 - (old[0] ?? 0) + (n1 - (old[1] ?? 0));
  } else {
    const oldCombined = (old[0] ?? 0) + (old[1] ?? 0);
    const newCombined = Math.max(0, draft[0] ?? oldCombined);
    newSlots = { 0: newCombined };
    lifeDelta = newCombined - oldCombined;
  }
  if (lifeDelta !== 0) {
    const prevLife = target.currentLife;
    target.currentLife -= lifeDelta;
    trackDeathQuipTransition(s, target.id, prevLife, target.currentLife, env);
  }
  if (!s.commanderDamage[source.id]) s.commanderDamage[source.id] = {};
  s.commanderDamage[source.id][target.id] = newSlots;
  const reachedLethal = Object.values(newSlots).some((v) => (v ?? 0) >= COMMANDER_DAMAGE_LETHAL);
  return { lifeDelta, reachedLethal };
}

/** Applies the open commander draft (if any) and closes the mode. */
export function confirmCommanderDraft(s: GameState, env: RulesEnv): void {
  const mode = s.commanderDamageMode;
  if (!mode) return;
  if (mode.kind === 'incoming') confirmIncoming(s, mode.targetIndex, env);
  else confirmOutgoing(s, mode.sourceIndex, env);
}

function confirmIncoming(s: GameState, t: number, env: RulesEnv): void {
  if (!inRange(s, t)) return;
  const pre = captureSnapshot(s);
  const oldLife = pre.players[t].currentLife;
  let anyLethal = false;
  let anyApplied = false;
  s.players.forEach((source, i) => {
    if (i === t) return;
    const r = applyDraftPair(s, source, t, s.draftBySourceIndex[i] ?? {}, env);
    if (r.lifeDelta !== 0) anyApplied = true;
    if (r.reachedLethal) anyLethal = true;
  });
  handleLifeLethalTransition(s, t, oldLife, pre, env);
  // 21 from one commander always asks "Did you Die?", whatever Auto-death says.
  if (anyLethal) setPendingDeath(s, t, pre);
  if (anyApplied) {
    hideReorderHandles(s);
    markActivity(s, env);
  }
  clearCommanderModeState(s);
  refreshDeathConfirmationValidity(s, t);
  notePossibleMatchEnd(s, env);
}

function confirmOutgoing(s: GameState, src: number, env: RulesEnv): void {
  if (!inRange(s, src)) return;
  const source = s.players[src];
  const pre = captureSnapshot(s);
  let anyApplied = false;
  const touched: number[] = [];
  const lethal: number[] = [];
  s.players.forEach((_target, i) => {
    if (i === src) return;
    const r = applyDraftPair(s, source, i, s.draftByTargetIndex[i] ?? {}, env);
    if (r.lifeDelta !== 0) anyApplied = true;
    if (r.reachedLethal) lethal.push(i);
    touched.push(i);
  });
  // Two-Headed Giant: damage to both opponents adds up on their shared life (CR 810.9)
  // before checking who reached 0.
  settleTeams(s, env);
  for (const i of touched) {
    handleLifeLethalTransition(s, i, pre.players[i].currentLife, pre, env);
    if (lethal.includes(i)) setPendingDeath(s, i, pre);
  }
  if (anyApplied) {
    hideReorderHandles(s);
    markActivity(s, env);
  }
  clearCommanderModeState(s);
  for (const i of touched) refreshDeathConfirmationValidity(s, i);
  notePossibleMatchEnd(s, env);
}

// ---- Public actions ----

/** Swipe left/right on seat `targetIndex`: edit damage every other seat has dealt to it. Discards an open poison draft. */
export function openCommanderDamageMode(state: GameState, targetIndex: number): GameState {
  return produce(state, (s) => openIncomingDraft(s, targetIndex));
}

/** Swipe down on seat `sourceIndex`: edit damage it has dealt to every other seat. Discards an open poison draft. */
export function openCommanderDamageOutMode(state: GameState, sourceIndex: number): GameState {
  return produce(state, (s) => openOutgoingDraft(s, sourceIndex));
}

/**
 * Changes a draft value. `editorIndex` is the source seat in incoming mode, or the target seat
 * in outgoing mode. Never below 0; slot 1 only when the source has a partner.
 */
export function adjustCommanderDamageDraft(
  state: GameState,
  editorIndex: number,
  slot: CommanderSlot,
  delta: number,
): GameState {
  return produce(state, (s) => adjustDraftInPlace(s, editorIndex, slot, delta));
}

/** Applies the draft: saves damage, moves life, handles knockouts and "Did you Die?". */
export function confirmCommanderDamage(state: GameState, env: RulesEnv): GameState {
  return produce(state, (s) => confirmCommanderDraft(s, env));
}

/**
 * Seat options > Add Partner: a second commander was cast, so seat `sourceIndex` now
 * tracks damage per commander. Damage so far (saved and in the open draft) stays on the first
 * commander; the second starts at 0. Works with the editor open or closed. No-op if the seat
 * already tracks two.
 */
export function splitCommanderDamage(state: GameState, sourceIndex: number): GameState {
  return produce(state, (s) => {
    if (!inRange(s, sourceIndex)) return;
    const source = s.players[sourceIndex];
    if (hasPartnerCommander(source)) return;
    source.commanderSplit = true;
    const mode = s.commanderDamageMode;
    if (!mode) return;
    if (mode.kind === 'incoming') {
      const draft = s.draftBySourceIndex[sourceIndex];
      if (draft) draft[1] = 0;
    } else if (mode.sourceIndex === sourceIndex) {
      for (const draft of Object.values(s.draftByTargetIndex)) draft[1] = 0;
    }
  });
}

/** Seat `sourceIndex` was split from seat options (not a partner card), so Remove Partner can merge it back. */
export function canMergeCommanderDamage(p: Player): boolean {
  return p.commanderSplit === true && p.partner === undefined;
}

/**
 * Seat options > Remove Partner: undoes a split (usually a mistaken add). The seat goes
 * back to one tracker, and any damage on the second commander, saved or in the open draft,
 * is added to the first, so life totals do not move. No-op unless the seat was split.
 */
export function mergeCommanderDamage(state: GameState, sourceIndex: number): GameState {
  return produce(state, (s) => {
    if (!inRange(s, sourceIndex)) return;
    const source = s.players[sourceIndex];
    if (!canMergeCommanderDamage(source)) return;
    delete source.commanderSplit;
    const fold = (slots: Slots): Slots => ({ 0: (slots[0] ?? 0) + (slots[1] ?? 0) });
    const saved = s.commanderDamage[source.id];
    if (saved) for (const t of Object.keys(saved)) saved[t] = fold(saved[t]);
    const mode = s.commanderDamageMode;
    if (!mode) return;
    if (mode.kind === 'incoming') {
      const draft = s.draftBySourceIndex[sourceIndex];
      if (draft) s.draftBySourceIndex[sourceIndex] = fold(draft);
    } else if (mode.sourceIndex === sourceIndex) {
      for (const k of Object.keys(s.draftByTargetIndex)) {
        const i = Number(k);
        s.draftByTargetIndex[i] = fold(s.draftByTargetIndex[i]);
      }
    }
  });
}

/** Closes the editor without applying anything. */
export function cancelCommanderDamageMode(state: GameState): GameState {
  return produce(state, (s) => clearCommanderModeState(s));
}
