/**
 * Shared helpers that mutate an Immer draft of the game. Not part of the public API:
 * screens and stores call the actions in game.ts and commanderDamage.ts instead.
 */
import { current, isDraft, type Draft } from 'immer';

import { isEliminated, isLostForGood, standingSides } from './elimination';
import { poisonLethal, sideName, sides } from './teams';
import type { GameState, RulesEnv, Snapshot } from './types';

/** Plain copy of a value from the draft, frozen in time (later edits to the draft do not leak in). */
export function plain<T>(value: T): T {
  return isDraft(value) ? (current(value as Draft<T>) as T) : value;
}

export function inRange(s: GameState, i: number | undefined): i is number {
  return i !== undefined && Number.isInteger(i) && i >= 0 && i < s.players.length;
}

export function captureSnapshot(s: GameState): Snapshot {
  return {
    players: plain(s.players),
    commanderDamage: plain(s.commanderDamage),
    deathQuips: plain(s.deathQuips),
  };
}

export function markActivity(s: GameState, env: RulesEnv): void {
  s.lastTableActivityAt = env.now();
}

export function hideReorderHandles(s: GameState): void {
  s.reorderHandlesHidden = true;
}

/** Alive to dead picks a taunt; dead to alive removes it. */
export function trackDeathQuipTransition(
  s: GameState,
  playerId: string,
  oldLife: number,
  newLife: number,
  env: RulesEnv,
): void {
  if (oldLife > 0 && newLife <= 0) {
    s.deathQuips[playerId] = env.randomDeathQuip();
  } else if (oldLife <= 0 && newLife > 0) {
    delete s.deathQuips[playerId];
  }
}

/** Commander or poison knockouts can happen without life reaching 0. Keeps a taunt already set. */
export function assignDeathQuipForElimination(s: GameState, playerId: string, env: RulesEnv): void {
  if (s.deathQuips[playerId] !== undefined) return;
  s.deathQuips[playerId] = env.randomDeathQuip();
}

export function hasCommanderTwentyOneAgainst(s: GameState, targetId: string): boolean {
  for (const byTarget of Object.values(s.commanderDamage)) {
    const slots = byTarget[targetId];
    if (!slots) continue;
    if (Object.values(slots).some((v) => (v ?? 0) >= 21)) return true;
  }
  return false;
}

export function setPendingDeath(s: GameState, index: number, snapshot: Snapshot): void {
  const p = s.players[index];
  p.deathConfirmationPending = true;
  if (s.pendingDeathSnapshots[p.id] === undefined) {
    s.pendingDeathSnapshots[p.id] = snapshot;
  }
}

/**
 * Life crossed from above 0 to 0 or below through something other than a life tap
 * (commander damage). Auto-death keeps a revive point; otherwise asks "Did you Die?".
 */
export function handleLifeLethalTransition(
  s: GameState,
  index: number,
  oldLife: number,
  snapshot: Snapshot,
  env: RulesEnv,
): void {
  if (!inRange(s, index)) return;
  if (!(oldLife > 0 && s.players[index].currentLife <= 0)) return;
  if (env.autoDeath) {
    s.reviveSnapshots[s.players[index].id] = snapshot;
  } else {
    setPendingDeath(s, index, snapshot);
  }
}

/** A pending death that no longer meets any kill condition is cancelled. */
export function refreshDeathConfirmationValidity(s: GameState, index: number): void {
  if (!inRange(s, index)) return;
  const p = s.players[index];
  if (!p.deathConfirmationPending) return;
  const wouldDie =
    p.currentLife <= 0 || p.toxicPoison >= poisonLethal(s) || hasCommanderTwentyOneAgainst(s, p.id);
  if (!wouldDie) {
    p.deathConfirmationPending = false;
    delete s.pendingDeathSnapshots[p.id];
    delete s.deathQuips[p.id];
  }
}

export function clearCommanderModeState(s: GameState): void {
  s.commanderDamageMode = undefined;
  s.draftBySourceIndex = {};
  s.draftByTargetIndex = {};
}

/** Ends the poison editor on one seat, or on every seat when `index` is left out. */
export function clearToxicModeState(s: GameState, index?: number): void {
  if (index === undefined) s.toxicDrafts = {};
  else delete s.toxicDrafts[index];
}

/** Closes one seat's options grid, or every seat's when `index` is left out. */
export function dismissSeatOptions(s: GameState, index?: number): void {
  s.expandedSeatOptionsIndices =
    index === undefined ? [] : s.expandedSeatOptionsIndices.filter((i) => i !== index);
}

/** New session id and clock; clears victory, knockout order, counters and swap flash. */
export function mintNewMatchSession(s: GameState, keepPod: boolean, env: RulesEnv): void {
  s.sessionId = env.newId();
  s.matchStartedAt = env.now();
  markActivity(s, env);
  s.victory = undefined;
  s.eliminationOrder = [];
  s.matchReviveCount = 0;
  s.matchResignCount = 0;
  s.seatSwapFlashGeneration += 1;
  s.seatSwapFlashIndices = [];
  if (!keepPod) s.activePodGroupId = undefined;
}

export function pruneCommanderDamage(s: GameState, validIds: Set<string>): void {
  const next: GameState['commanderDamage'] = {};
  for (const [fromId, inner] of Object.entries(plain(s.commanderDamage))) {
    if (!validIds.has(fromId)) continue;
    const innerNext: Record<string, (typeof inner)[string]> = {};
    for (const [toId, slots] of Object.entries(inner)) {
      if (validIds.has(toId)) innerNext[toId] = slots;
    }
    if (Object.keys(innerNext).length > 0) next[fromId] = innerNext;
  }
  s.commanderDamage = next;
}

export function filterKeys<V>(
  record: Record<string, V>,
  keep: (key: string) => boolean,
): Record<string, V> {
  const out: Record<string, V> = {};
  for (const [k, v] of Object.entries(record)) if (keep(k)) out[k] = v;
  return out;
}

/** Drops ids no longer knocked out; appends newly knocked-out ids in seat order. */
export function syncEliminationOrder(s: GameState): void {
  const byId = new Map(s.players.map((p) => [p.id, p]));
  s.eliminationOrder = s.eliminationOrder.filter((id) => {
    const p = byId.get(id);
    return p !== undefined && isEliminated(p);
  });
  for (const p of s.players) {
    if (isEliminated(p) && !s.eliminationOrder.includes(p.id)) s.eliminationOrder.push(p.id);
  }
}

// ---- Two-Headed Giant ----

/**
 * Sets each team's pool from its first player and copies it to the teammates. For changes
 * that set life outright (resets, revive, a new game), where there is no delta to merge.
 */
export function deriveTeamPools(s: GameState): void {
  if (!s.twoHeadedGiant) return;
  const pools: GameState['twoHeadedGiant'] = { life: [], poison: [] };
  for (const side of sides(s)) {
    const first = s.players[side[0]];
    pools.life.push(first.currentLife);
    pools.poison.push(first.toxicPoison);
  }
  s.twoHeadedGiant = pools;
  applyTeamPools(s);
}

/** Copies each team's pool onto its players (life and poison belong to the team's seats). */
export function applyTeamPools(s: GameState): void {
  const pools = s.twoHeadedGiant;
  if (!pools) return;
  sides(s).forEach((side, t) => {
    for (const i of side) {
      s.players[i].currentLife = pools.life[t] ?? s.players[i].currentLife;
      s.players[i].toxicPoison = pools.poison[t] ?? s.players[i].toxicPoison;
    }
  });
}

/**
 * Two-Headed Giant bookkeeping after any change (no-op otherwise):
 * 1. Life and poison changes on each player are added to the team pool (CR 810.9, 810.10), and
 *    every teammate shows the new pool.
 * 2. "Did you Die?" is asked of the whole team, or of nobody once the team is safe again.
 * 3. A player out to commander damage or poison takes the teammates out too (CR 810.8a).
 * 4. Knocked-out teammates share the revive point and each get a quip; standing ones get neither.
 */
export function settleTeams(s: GameState, env?: RulesEnv): void {
  const pools = s.twoHeadedGiant;
  if (!pools) return;
  sides(s).forEach((side, t) => {
    const members = side.map((i) => s.players[i]);
    const baseLife = pools.life[t] ?? members[0].currentLife;
    const basePoison = pools.poison[t] ?? members[0].toxicPoison;
    let life = baseLife;
    let poison = basePoison;
    for (const p of members) {
      life += p.currentLife - baseLife;
      poison += p.toxicPoison - basePoison;
    }
    poison = Math.max(0, poison);
    pools.life[t] = life;
    pools.poison[t] = poison;
    for (const p of members) {
      p.currentLife = life;
      p.toxicPoison = poison;
    }

    const lethal = poisonLethal(s);
    const dying =
      life <= 0 || poison >= lethal || members.some((p) => hasCommanderTwentyOneAgainst(s, p.id));
    if (members.some((p) => p.deathConfirmationPending)) {
      const snap = members.map((p) => s.pendingDeathSnapshots[p.id]).find((x) => x !== undefined);
      for (const p of members) {
        if (!dying) {
          p.deathConfirmationPending = false;
          delete s.pendingDeathSnapshots[p.id];
        } else if (
          !p.deathConfirmationPending &&
          !isLostForGood(p) &&
          !s.eliminationOrder.includes(p.id) &&
          snap !== undefined
        ) {
          // Out only through the shared total just now: asked along with the teammate.
          p.deathConfirmationPending = true;
          s.pendingDeathSnapshots[p.id] = plain(snap);
        }
      }
    }

    const teamLost = members.some(
      (p) => !p.deathConfirmationPending && (p.lostToCommanderDamage || p.lostToToxicPoison),
    );
    for (const p of members) {
      const ownLoss = p.lostToCommanderDamage || p.lostToToxicPoison;
      if (teamLost && !ownLoss && !p.deathConfirmationPending) p.lostWithTeam = true;
      else delete p.lostWithTeam;
    }

    const revivePoint = members.map((p) => s.reviveSnapshots[p.id]).find((x) => x !== undefined);
    for (const p of members) {
      if (isEliminated(p)) {
        if (revivePoint !== undefined && s.reviveSnapshots[p.id] === undefined) {
          s.reviveSnapshots[p.id] = plain(revivePoint);
        }
        if (env) assignDeathQuipForElimination(s, p.id, env);
      } else {
        delete s.reviveSnapshots[p.id];
        if (!p.deathConfirmationPending) delete s.deathQuips[p.id];
      }
    }
  });
}

/** Runs after every change that might end the match. Pass `env` so knocked-out teammates get a quip. */
export function notePossibleMatchEnd(s: GameState, env?: RulesEnv): void {
  settleTeams(s, env);
  syncEliminationOrder(s);
  s.matchLifecycleTick += 1;
  const standing = standingSides(s);
  if (standing.length === 1) {
    const side = standing[0];
    const i = side[0];
    const p = s.players[i];
    const playerName = sideName(s, side);
    if (s.victory === undefined || s.victory.playerId !== p.id) {
      s.victory = { seatIndex: i, playerName, playerId: p.id };
    }
  } else {
    s.victory = undefined;
  }
}
