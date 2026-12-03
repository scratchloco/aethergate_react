/**
 * Analytics for changes on the table that the Swift app logged inside `GameState`: seat options,
 * commander damage mode and poison mode opening, confirming and cancelling. The rules here are
 * pure, so instead of logging inside them we compare the table before and after each change.
 *
 * - A new session (restart, rematch, new game) logs its own reset events instead.
 * - Seats that moved or changed (swap, resize) close modes silently, like Swift.
 * - A mode that closes with its draft applied (or with nothing to apply) is "confirmed". A draft
 *   thrown away because another mode opened is "cancelled" with `mode_switch`.
 */
import { hasPartnerCommander } from '../rules/commanderDamage';
import { isEliminated } from '../rules/elimination';
import { isToxicModeOpen, toxicSeatIndices } from '../rules/poison';
import type { CommanderDamageMode, GameState, Slots } from '../rules/types';
import {
  commanderModeCancelled,
  commanderModeConfirmed,
  commanderModeOpened,
  seatOptionsClosed,
  seatOptionsOpened,
  toxicModeCancelled,
  toxicModeConfirmed,
  toxicModeOpened,
  type CommanderDamageDirection,
  type DraftMetrics,
  type SeatOptionsCloseReason,
} from './telemetry';

/** What the caller knows that the before/after tables do not show. */
export type GameChangeHint = { seatOptionsCloseReason?: SeatOptionsCloseReason };

function focusOf(mode: CommanderDamageMode): number {
  return mode.kind === 'incoming' ? mode.targetIndex : mode.sourceIndex;
}

function directionOf(mode: CommanderDamageMode): CommanderDamageDirection {
  return mode.kind === 'incoming' ? 'in' : 'out';
}

function sameMode(a: CommanderDamageMode | undefined, b: CommanderDamageMode | undefined): boolean {
  return a !== undefined && b !== undefined && a.kind === b.kind && focusOf(a) === focusOf(b);
}

function sameSeats(a: GameState, b: GameState): boolean {
  return (
    a.players.length === b.players.length && a.players.every((p, i) => p.id === b.players[i]?.id)
  );
}

type DraftPair = { sourceIndex: number; targetIndex: number; draft: Slots };

/** Every source -> target draft the open mode would write. */
function draftPairs(game: GameState, mode: CommanderDamageMode): DraftPair[] {
  const focus = focusOf(mode);
  const drafts = mode.kind === 'incoming' ? game.draftBySourceIndex : game.draftByTargetIndex;
  return game.players.flatMap((_, i) => {
    if (i === focus) return [];
    const draft = drafts[i] ?? {};
    return mode.kind === 'incoming'
      ? [{ sourceIndex: i, targetIndex: focus, draft }]
      : [{ sourceIndex: focus, targetIndex: i, draft }];
  });
}

function savedSlots(game: GameState, pair: DraftPair): Slots {
  const source = game.players[pair.sourceIndex];
  const target = game.players[pair.targetIndex];
  if (!source || !target) return {};
  return game.commanderDamage[source.id]?.[target.id] ?? {};
}

/** The slots a confirm would save for one pair (same math as the rules and Swift metrics). */
function slotsAfterConfirm(game: GameState, pair: DraftPair): { values: number[]; old: number[] } {
  const source = game.players[pair.sourceIndex];
  const old = savedSlots(game, pair);
  if (source && hasPartnerCommander(source)) {
    const o0 = old[0] ?? 0;
    const o1 = old[1] ?? 0;
    return {
      values: [Math.max(0, pair.draft[0] ?? o0), Math.max(0, pair.draft[1] ?? o1)],
      old: [o0, o1],
    };
  }
  const combined = (old[0] ?? 0) + (old[1] ?? 0);
  return { values: [Math.max(0, pair.draft[0] ?? combined)], old: [combined] };
}

/** Swift `commanderIncomingDraftMetrics` / `commanderOutgoingDraftMetrics`. */
export function commanderDraftMetrics(game: GameState, mode: CommanderDamageMode): DraftMetrics {
  let draftDeltaTotal = 0;
  let slotsEditedCount = 0;
  for (const pair of draftPairs(game, mode)) {
    const { values, old } = slotsAfterConfirm(game, pair);
    values.forEach((v, i) => {
      draftDeltaTotal += Math.abs(v - old[i]);
      if (v !== old[i]) slotsEditedCount += 1;
    });
  }
  return { draftDeltaTotal, slotsEditedCount };
}

/** Pairs whose draft changes something. */
function editedPairs(game: GameState, mode: CommanderDamageMode): DraftPair[] {
  return draftPairs(game, mode).filter((pair) => {
    const { values, old } = slotsAfterConfirm(game, pair);
    return values.some((v, i) => v !== old[i]);
  });
}

/** True when `next` holds the damage the draft in `prev` asked for. */
function commanderDraftApplied(prev: GameState, next: GameState, mode: CommanderDamageMode) {
  return editedPairs(prev, mode).every((pair) => {
    const { values } = slotsAfterConfirm(prev, pair);
    const saved = savedSlots(next, pair);
    if (values.length === 2) return (saved[0] ?? 0) === values[0] && (saved[1] ?? 0) === values[1];
    return (saved[0] ?? 0) + (saved[1] ?? 0) === values[0];
  });
}

function trackCommanderMode(prev: GameState, next: GameState): void {
  const before = prev.commanderDamageMode;
  const after = next.commanderDamageMode;
  if (sameMode(before, after)) return;
  if (before) {
    const focus = focusOf(before);
    const direction = directionOf(before);
    const metrics = commanderDraftMetrics(prev, before);
    if (metrics.slotsEditedCount === 0 || commanderDraftApplied(prev, next, before)) {
      const touched =
        before.kind === 'incoming'
          ? [focus]
          : editedPairs(prev, before).map((pair) => pair.targetIndex);
      const outcome = {
        eliminationHappened: touched.some((i) => {
          const p = next.players[i];
          return p !== undefined && isEliminated(p);
        }),
        deathConfirmationPendingSet: touched.some(
          (i) => next.players[i]?.deathConfirmationPending === true,
        ),
      };
      const focusPlayer = prev.players[focus];
      const wasOut = focusPlayer !== undefined && isEliminated(focusPlayer);
      commanderModeConfirmed(focus, direction, next, outcome, metrics, wasOut);
    } else if (after !== undefined || isToxicModeOpen(next)) {
      commanderModeCancelled(focus, direction, next, 'mode_switch', metrics);
    }
  }
  if (after) commanderModeOpened(focusOf(after), directionOf(after), next);
}

/** Each seat has its own poison editor, so each one logs on its own. */
function trackToxicMode(prev: GameState, next: GameState): void {
  for (const before of toxicSeatIndices(prev)) {
    if (next.toxicDrafts[before] !== undefined) continue;
    const old = prev.players[before]?.toxicPoison ?? 0;
    const draft = Math.max(0, prev.toxicDrafts[before] ?? 0);
    const delta = Math.abs(draft - old);
    const metrics = { draftDeltaTotal: delta, slotsEditedCount: delta !== 0 ? 1 : 0 };
    const seat = next.players[before];
    if (seat && (delta === 0 || seat.toxicPoison === draft)) {
      toxicModeConfirmed(
        before,
        next,
        {
          eliminationHappened: isEliminated(seat),
          deathConfirmationPendingSet: seat.deathConfirmationPending,
        },
        metrics,
      );
    } else if (next.commanderDamageMode !== undefined) {
      toxicModeCancelled(before, next, 'mode_switch', metrics);
    }
  }
  for (const after of toxicSeatIndices(next)) {
    if (prev.toxicDrafts[after] === undefined) toxicModeOpened(after, next);
  }
}

function trackSeatOptions(prev: GameState, next: GameState, hint: GameChangeHint): void {
  const before = prev.expandedSeatOptionsIndices;
  const after = next.expandedSeatOptionsIndices;
  if (before === after) return;
  for (const i of before) {
    if (!after.includes(i)) seatOptionsClosed(i, hint.seatOptionsCloseReason ?? 'other', next);
  }
  for (const i of after) if (!before.includes(i)) seatOptionsOpened(i, next);
}

/** Logs what changed between two tables. Called by the game store after every change. */
export function trackGameChange(prev: GameState, next: GameState, hint: GameChangeHint = {}): void {
  if (prev.sessionId !== next.sessionId || !sameSeats(prev, next)) return;
  // Same order as Swift's settleTransientModes: seat options, commander damage, poison.
  trackSeatOptions(prev, next, hint);
  trackCommanderMode(prev, next);
  trackToxicMode(prev, next);
}
