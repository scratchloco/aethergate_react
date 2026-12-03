/**
 * The game table: new games, life, death and revive, resets, seat edits.
 * Ported from `GameState.swift` (see docs/blueprint/02-game-rules.md).
 *
 * Every action is a pure function: it takes the current table and returns a new one,
 * leaving the old one untouched. Settings, the clock and id generation come in through `env`.
 */
import { produce } from 'immer';

import { confirmCommanderDraft } from './commanderDamage';
import { isEliminated, isLostForGood } from './elimination';
import {
  assignDeathQuipForElimination,
  captureSnapshot,
  clearCommanderModeState,
  deriveTeamPools,
  clearToxicModeState,
  dismissSeatOptions,
  filterKeys,
  hasCommanderTwentyOneAgainst,
  hideReorderHandles,
  inRange,
  markActivity,
  mintNewMatchSession as mintSessionInPlace,
  notePossibleMatchEnd,
  plain,
  pruneCommanderDamage,
  refreshDeathConfirmationValidity,
  setPendingDeath,
  trackDeathQuipTransition,
} from './internal';
import { confirmToxicDraft } from './poison';
import {
  poisonLethal,
  supportsTwoHeadedGiant,
  teamIndexOf,
  teammateIndices,
  TWO_HEADED_GIANT_LIFE,
} from './teams';
import {
  DEFAULT_ORANGE,
  type GameState,
  type Player,
  type RGB,
  type RulesEnv,
  type SeatCard,
  type TeamPools,
} from './types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const DEFAULT_STARTING_LIFE = 40;
/** How long both seats flash after a swap. */
export const SEAT_SWAP_FLASH_MS = 420;

/** What a seat needs from a saved player profile. */
export type SeatProfile = {
  id: string;
  displayName: string;
  seatStroke: RGB;
  seatText: RGB;
  seatTextMatchesStroke: boolean;
};

function assertPlayerCount(n: number): void {
  if (!Number.isInteger(n) || n < MIN_PLAYERS || n > MAX_PLAYERS) {
    throw new RangeError(`Player count must be ${MIN_PLAYERS} to ${MAX_PLAYERS}, got ${n}`);
  }
}

/** A fresh guest seat: "Player N", default orange, no profile or commander. */
export function guestPlayer(index: number, life: number, env: RulesEnv): Player {
  return {
    id: env.newId(),
    name: `Player ${index + 1}`,
    currentLife: life,
    startingLife: life,
    seatStroke: { ...DEFAULT_ORANGE },
    seatText: { ...DEFAULT_ORANGE },
    seatTextMatchesStroke: true,
    lostToCommanderDamage: false,
    toxicPoison: 0,
    lostToToxicPoison: false,
    deathConfirmationPending: false,
  };
}

export function createGame(
  env: RulesEnv,
  options: {
    playerCount?: number;
    startingLife?: number;
    podId?: string;
    /** Two-Headed Giant (4 or 6 seats only): teams share life, starting at 30. */
    twoHeadedGiant?: boolean;
  } = {},
): GameState {
  const playerCount = options.playerCount ?? 4;
  assertPlayerCount(playerCount);
  const teams = options.twoHeadedGiant === true && supportsTwoHeadedGiant(playerCount);
  const startingLife = teams
    ? TWO_HEADED_GIANT_LIFE
    : (options.startingLife ?? DEFAULT_STARTING_LIFE);
  const now = env.now();
  const game: GameState = {
    players: Array.from({ length: playerCount }, (_, i) => guestPlayer(i, startingLife, env)),
    sessionId: env.newId(),
    matchStartedAt: now,
    lastTableActivityAt: now,
    activePodGroupId: options.podId,
    matchLifecycleTick: 0,
    seatSwapFlashIndices: [],
    seatSwapFlashGeneration: 0,
    commanderDamage: {},
    draftBySourceIndex: {},
    draftByTargetIndex: {},
    expandedSeatOptionsIndices: [],
    toxicDrafts: {},
    reorderHandlesHidden: false,
    eliminationOrder: [],
    matchReviveCount: 0,
    matchResignCount: 0,
    deathQuips: {},
    reviveSnapshots: {},
    pendingDeathSnapshots: {},
  };
  if (!teams) return game;
  return produce(game, (s) => {
    s.twoHeadedGiant = { life: [], poison: [] };
    deriveTeamPools(s);
  });
}

function applyColorsInPlace(p: Player, stroke: RGB, text: RGB, matches: boolean): void {
  p.seatStroke = { ...stroke };
  p.seatTextMatchesStroke = matches;
  p.seatText = matches ? { ...stroke } : { ...text };
}

/** One seat per profile, in order, with the profile's name and colors (a pod or picked players). */
export function seatingFromProfiles(
  profiles: SeatProfile[],
  env: RulesEnv,
  options: { startingLife?: number; podId?: string } = {},
): GameState {
  const game = createGame(env, {
    playerCount: profiles.length,
    startingLife: options.startingLife,
    podId: options.podId,
  });
  return produce(game, (s) => {
    profiles.forEach((profile, i) => {
      const p = s.players[i];
      p.name = profile.displayName;
      p.linkedProfileId = profile.id;
      applyColorsInPlace(p, profile.seatStroke, profile.seatText, profile.seatTextMatchesStroke);
    });
  });
}

// ---- Modes and seat options ----

/** Closes every seat's options and applies any open commander or poison draft. Call before any overlay or sheet opens. */
export function settleTransientModes(state: GameState, env: RulesEnv): GameState {
  return produce(state, (s) => {
    dismissSeatOptions(s);
    confirmCommanderDraft(s, env);
    confirmToxicDraft(s, env);
  });
}

/** Opens one seat's options grid. Other seats keep theirs, so several players can use them at once. */
export function openSeatOptions(state: GameState, index: number): GameState {
  return produce(state, (s) => {
    if (inRange(s, index) && !s.expandedSeatOptionsIndices.includes(index)) {
      s.expandedSeatOptionsIndices.push(index);
    }
  });
}

/** Closes one seat's options grid, or every seat's when `index` is left out. */
export function closeSeatOptions(state: GameState, index?: number): GameState {
  return produce(state, (s) => dismissSeatOptions(s, index));
}

/** Double-tap on a reorder handle hides all of them until the next reset. */
export function hideSeatReorderHandles(state: GameState): GameState {
  return produce(state, (s) => hideReorderHandles(s));
}

// ---- Life ----

/** Tap or hold on a seat. Life has no floor. */
export function adjustLife(
  state: GameState,
  index: number,
  delta: number,
  env: RulesEnv,
): GameState {
  return produce(state, (s) => {
    if (!inRange(s, index)) return;
    const p = s.players[index];
    if (isLostForGood(p)) return;
    const id = p.id;
    const oldLife = p.currentLife;
    const snap = captureSnapshot(s);
    p.currentLife += delta;
    const newLife = p.currentLife;
    if (oldLife !== newLife) {
      hideReorderHandles(s);
      markActivity(s, env);
    }
    if (env.autoDeath) {
      trackDeathQuipTransition(s, id, oldLife, newLife, env);
      if (oldLife > 0 && newLife <= 0) s.reviveSnapshots[id] = snap;
    } else {
      if (oldLife > 0 && newLife <= 0) {
        setPendingDeath(s, index, snap);
      } else if (newLife > 0) {
        p.deathConfirmationPending = false;
        delete s.pendingDeathSnapshots[id];
        delete s.deathQuips[id];
      }
      if (!p.deathConfirmationPending) trackDeathQuipTransition(s, id, oldLife, newLife, env);
    }
    refreshDeathConfirmationValidity(s, index);
    notePossibleMatchEnd(s, env);
  });
}

// ---- Death, resign, revive ----

/** `settle: false` leaves the end-of-change bookkeeping to the caller (for confirming several at once). */
function confirmPendingDeathInPlace(
  s: GameState,
  playerId: string,
  env: RulesEnv,
  settle = true,
): boolean {
  const idx = s.players.findIndex((p) => p.id === playerId);
  if (idx < 0 || !s.players[idx].deathConfirmationPending) return false;
  const pre = s.pendingDeathSnapshots[playerId];
  if (pre === undefined) return false;
  delete s.pendingDeathSnapshots[playerId];
  s.reviveSnapshots[playerId] = plain(pre);
  const p = s.players[idx];
  p.deathConfirmationPending = false;
  if (p.toxicPoison >= poisonLethal(s)) p.lostToToxicPoison = true;
  if (hasCommanderTwentyOneAgainst(s, playerId)) p.lostToCommanderDamage = true;
  assignDeathQuipForElimination(s, playerId, env);
  markActivity(s, env);
  if (settle) notePossibleMatchEnd(s, env);
  return true;
}

/**
 * "Did you Die?" answered yes. Makes the knockout final and enables Revive. In Two-Headed
 * Giant the whole team goes out together (CR 810.8a).
 */
export function confirmPendingDeath(state: GameState, playerId: string, env: RulesEnv): GameState {
  return produce(state, (s) => {
    const seat = s.players.findIndex((p) => p.id === playerId);
    const teammateIds = seat < 0 ? [] : teammateIndices(s, seat).map((i) => s.players[i].id);
    let changed = confirmPendingDeathInPlace(s, playerId, env, false);
    for (const id of teammateIds)
      changed = confirmPendingDeathInPlace(s, id, env, false) || changed;
    if (changed) notePossibleMatchEnd(s, env);
  });
}

/** Turning Auto-death on confirms every pending death that is from life alone (not poison or 21). */
export function flushPendingDeathsForAutoDeathOn(state: GameState, env: RulesEnv): GameState {
  return produce(state, (s) => {
    const ids = s.players
      .filter(
        (p) =>
          p.deathConfirmationPending &&
          p.currentLife <= 0 &&
          p.toxicPoison < poisonLethal(s) &&
          !hasCommanderTwentyOneAgainst(s, p.id),
      )
      .map((p) => p.id);
    for (const id of ids) confirmPendingDeathInPlace(s, id, env, false);
    if (ids.length > 0) notePossibleMatchEnd(s, env);
  });
}

/** Concede from seat options: life goes to 0 and Revive is available. */
export function resignSeat(state: GameState, index: number, env: RulesEnv): GameState {
  return produce(state, (s) => {
    if (!inRange(s, index)) return;
    const p = s.players[index];
    if (isEliminated(p)) return;
    const pre = captureSnapshot(s);
    const oldLife = p.currentLife;
    p.deathConfirmationPending = false;
    p.lostToCommanderDamage = false;
    p.lostToToxicPoison = false;
    p.currentLife = 0;
    trackDeathQuipTransition(s, p.id, oldLife, 0, env);
    s.reviveSnapshots[p.id] = pre;
    assignDeathQuipForElimination(s, p.id, env);
    markActivity(s, env);
    notePossibleMatchEnd(s, env);
    s.matchResignCount += 1;
  });
}

export function canRevive(state: GameState, playerId: string): boolean {
  return state.reviveSnapshots[playerId] !== undefined;
}

/** Puts the whole table back exactly as it was just before this player was knocked out. */
export function revive(state: GameState, playerId: string, env: RulesEnv): GameState {
  return produce(state, (s) => {
    if (!s.players.some((p) => p.id === playerId)) return;
    const snapDraft = s.reviveSnapshots[playerId];
    if (snapDraft === undefined) return;
    const snap = plain(snapDraft);
    s.players = snap.players;
    s.commanderDamage = snap.commanderDamage;
    s.deathQuips = snap.deathQuips;
    delete s.reviveSnapshots[playerId];
    // Teammates went out together and come back together.
    const seat = s.players.findIndex((p) => p.id === playerId);
    if (seat >= 0) {
      for (const i of teammateIndices(s, seat)) delete s.reviveSnapshots[s.players[i].id];
    }
    deriveTeamPools(s);
    clearCommanderModeState(s);
    clearToxicModeState(s);
    markActivity(s, env);
    notePossibleMatchEnd(s, env);
    s.matchReviveCount += 1;
  });
}

/** The taunt for a knocked-out player, or `fallback` when none was picked. */
export function deathQuip(state: GameState, playerId: string, fallback: string): string {
  return state.deathQuips[playerId] ?? fallback;
}

// ---- Resets ----

/** New session id and clock (keeps the pod when `keepPod`). */
export function mintNewMatchSession(state: GameState, keepPod: boolean, env: RulesEnv): GameState {
  return produce(state, (s) => mintSessionInPlace(s, keepPod, env));
}

/** Rematch: same seats, everyone back to their starting life, all damage and poison cleared. */
export function resetToStartingLife(state: GameState, env: RulesEnv): GameState {
  return produce(state, (s) => {
    mintSessionInPlace(s, true, env);
    s.reorderHandlesHidden = false;
    s.reviveSnapshots = {};
    s.pendingDeathSnapshots = {};
    s.commanderDamage = {};
    s.deathQuips = {};
    clearCommanderModeState(s);
    clearToxicModeState(s);
    for (const p of s.players) {
      p.currentLife = p.startingLife;
      delete p.commanderSplit;
      delete p.lostWithTeam;
      p.lostToCommanderDamage = false;
      p.toxicPoison = 0;
      p.lostToToxicPoison = false;
      p.deathConfirmationPending = false;
    }
    deriveTeamPools(s);
    markActivity(s, env);
    notePossibleMatchEnd(s, env);
  });
}

function setUniformLifeInPlace(s: GameState, value: number, env: RulesEnv): void {
  s.reviveSnapshots = {};
  s.pendingDeathSnapshots = {};
  for (const p of s.players) {
    const oldLife = p.currentLife;
    p.startingLife = value;
    p.currentLife = value;
    p.deathConfirmationPending = false;
    trackDeathQuipTransition(s, p.id, oldLife, value, env);
  }
  deriveTeamPools(s);
  markActivity(s, env);
  notePossibleMatchEnd(s, env);
}

function resizeInPlace(s: GameState, newCount: number, fallbackLife: number, env: RulesEnv): void {
  assertPlayerCount(newCount);
  if (newCount === s.players.length) return;
  if (!supportsTwoHeadedGiant(newCount)) delete s.twoHeadedGiant;
  s.reorderHandlesHidden = false;
  const templateLife = s.players[0]?.startingLife ?? fallbackLife;
  if (newCount > s.players.length) {
    for (let i = s.players.length; i < newCount; i++)
      s.players.push(guestPlayer(i, templateLife, env));
  } else {
    s.players.splice(newCount);
  }
  const valid = new Set(s.players.map((p) => p.id));
  s.deathQuips = filterKeys(plain(s.deathQuips), (k) => valid.has(k));
  s.reviveSnapshots = filterKeys(plain(s.reviveSnapshots), (k) => valid.has(k));
  s.pendingDeathSnapshots = filterKeys(plain(s.pendingDeathSnapshots), (k) => valid.has(k));
  pruneCommanderDamage(s, valid);

  const n = s.players.length;
  s.expandedSeatOptionsIndices = s.expandedSeatOptionsIndices.filter((i) => i < n);
  const mode = s.commanderDamageMode;
  const focus = mode ? (mode.kind === 'incoming' ? mode.targetIndex : mode.sourceIndex) : undefined;
  if (focus !== undefined && focus >= n) {
    clearCommanderModeState(s);
  } else {
    s.draftBySourceIndex = filterKeys(plain(s.draftBySourceIndex), (k) => Number(k) < n);
    s.draftByTargetIndex = filterKeys(plain(s.draftByTargetIndex), (k) => Number(k) < n);
  }
  s.toxicDrafts = filterKeys(plain(s.toxicDrafts), (k) => Number(k) < n);
  notePossibleMatchEnd(s, env);
}

/**
 * Game Setup player count: fewer seats drops them from the end (with their data); more appends
 * guests with the first seat's starting life.
 */
export function resizePlayerCount(
  state: GameState,
  newCount: number,
  env: RulesEnv,
  fallbackLife = DEFAULT_STARTING_LIFE,
): GameState {
  return produce(state, (s) => resizeInPlace(s, newCount, fallbackLife, env));
}

/**
 * Restart Game / Game Setup applied: a fresh match on the same seats (names, profiles,
 * commanders and colors kept), resized to `playerCount`, everyone at `startingLife`.
 */
export function applyGameSetup(
  state: GameState,
  playerCount: number,
  startingLife: number,
  env: RulesEnv,
): GameState {
  assertPlayerCount(playerCount);
  return produce(state, (s) => {
    const life = Math.max(0, startingLife);
    mintSessionInPlace(s, true, env);
    s.reorderHandlesHidden = false;
    dismissSeatOptions(s);
    resizeInPlace(s, playerCount, life, env);
    setUniformLifeInPlace(s, life, env);
    s.commanderDamage = {};
    clearCommanderModeState(s);
    clearToxicModeState(s);
    s.deathQuips = {};
    s.reviveSnapshots = {};
    s.pendingDeathSnapshots = {};
    s.eliminationOrder = [];
    s.victory = undefined;
    for (const p of s.players) {
      p.currentLife = life;
      p.startingLife = life;
      delete p.commanderSplit;
      delete p.lostWithTeam;
      p.lostToCommanderDamage = false;
      p.toxicPoison = 0;
      p.lostToToxicPoison = false;
      p.deathConfirmationPending = false;
    }
    deriveTeamPools(s);
    markActivity(s, env);
    notePossibleMatchEnd(s, env);
  });
}

/**
 * The one-tap Two-Headed Giant switch: a fresh match on the same seats. On: neighbors pair
 * into teams sharing 30 life (4 or 6 seats only; otherwise nothing changes). Off: back to
 * free-for-all at the standard 40.
 */
export function setTwoHeadedGiant(state: GameState, on: boolean, env: RulesEnv): GameState {
  const n = state.players.length;
  if (on && !supportsTwoHeadedGiant(n)) return state;
  const fresh = applyGameSetup(state, n, on ? TWO_HEADED_GIANT_LIFE : DEFAULT_STARTING_LIFE, env);
  return produce(fresh, (s) => {
    if (on) s.twoHeadedGiant = { life: [], poison: [] };
    else delete s.twoHeadedGiant;
    deriveTeamPools(s);
    notePossibleMatchEnd(s, env);
  });
}

/** Sets every seat's starting and current life to the same total. */
export function applyUniformStartingLife(
  state: GameState,
  value: number,
  env: RulesEnv,
): GameState {
  return produce(state, (s) => setUniformLifeInPlace(s, value, env));
}

/** Sets each seat's starting and current life (manual starting life in setup). */
export function applyPerSeatStartingLife(
  state: GameState,
  values: number[],
  env: RulesEnv,
): GameState {
  if (values.length !== state.players.length) {
    throw new RangeError(`Expected ${state.players.length} life values, got ${values.length}`);
  }
  return produce(state, (s) => {
    s.reviveSnapshots = {};
    s.pendingDeathSnapshots = {};
    s.players.forEach((p, i) => {
      const oldLife = p.currentLife;
      p.startingLife = values[i];
      p.currentLife = values[i];
      p.deathConfirmationPending = false;
      trackDeathQuipTransition(s, p.id, oldLife, values[i], env);
    });
    deriveTeamPools(s);
    markActivity(s, env);
    notePossibleMatchEnd(s, env);
  });
}

/**
 * Swap two seats so the screen matches who sits where. Data keyed by player id
 * (damage, quips, revive points) is untouched. Both seats flash; call `clearSeatSwapFlash`
 * with the returned `seatSwapFlashGeneration` after SEAT_SWAP_FLASH_MS.
 */
export function swapPlayers(state: GameState, a: number, b: number): GameState {
  return produce(state, (s) => {
    if (a === b || !inRange(s, a) || !inRange(s, b)) return;
    clearCommanderModeState(s);
    clearToxicModeState(s);
    dismissSeatOptions(s);
    const pa = plain(s.players[a]);
    const pb = plain(s.players[b]);
    s.players[a] = pb;
    s.players[b] = pa;
    s.seatSwapFlashGeneration += 1;
    s.seatSwapFlashIndices = [a, b];
    // Team life and poison stay with the team's seats.
    if (s.twoHeadedGiant) s.players = teamPooledPlayers(plain(s.players), s.twoHeadedGiant);
  });
}

/** Ends the swap flash, unless a newer swap has started its own. */
export function clearSeatSwapFlash(state: GameState, generation: number): GameState {
  return produce(state, (s) => {
    if (s.seatSwapFlashGeneration === generation) s.seatSwapFlashIndices = [];
  });
}

/** Players with each seat's life and poison taken from its team's pool. */
function teamPooledPlayers(players: Player[], pools: TeamPools): Player[] {
  return players.map((p, i) => {
    const t = teamIndexOf(i);
    return {
      ...p,
      currentLife: pools.life[t] ?? p.currentLife,
      toxicPoison: pools.poison[t] ?? p.toxicPoison,
    };
  });
}

// ---- Seat edits ----

/** Trims; an empty name is ignored. */
export function setPlayerName(state: GameState, index: number, name: string): GameState {
  return produce(state, (s) => {
    const trimmed = name.trim();
    if (inRange(s, index) && trimmed.length > 0) s.players[index].name = trimmed;
  });
}

export function setLinkedProfile(state: GameState, index: number, profileId: string): GameState {
  return produce(state, (s) => {
    if (inRange(s, index)) s.players[index].linkedProfileId = profileId;
  });
}

/** Seat options: use a saved player's name, link and colors on this seat. */
export function applySavedProfileToSeat(
  state: GameState,
  index: number,
  profile: SeatProfile,
): GameState {
  return produce(state, (s) => {
    if (!inRange(s, index)) return;
    const trimmed = profile.displayName.trim();
    if (trimmed.length === 0) return;
    const p = s.players[index];
    p.name = trimmed;
    p.linkedProfileId = profile.id;
    applyColorsInPlace(p, profile.seatStroke, profile.seatText, profile.seatTextMatchesStroke);
    notePossibleMatchEnd(s);
  });
}

/** Picking a commander clears partner and background (the new one may not allow them). */
export function applyCommanderToSeat(
  state: GameState,
  index: number,
  commander: SeatCard,
): GameState {
  return produce(state, (s) => {
    if (!inRange(s, index)) return;
    const p = s.players[index];
    p.commander = commander;
    p.partner = undefined;
    p.background = undefined;
  });
}

/** Sets commander, partner and background together (commander picker finished). */
export function setSeatCards(
  state: GameState,
  index: number,
  cards: { commander?: SeatCard; partner?: SeatCard; background?: SeatCard },
): GameState {
  return produce(state, (s) => {
    if (!inRange(s, index)) return;
    const p = s.players[index];
    p.commander = cards.commander;
    p.partner = cards.partner;
    p.background = cards.background;
  });
}

export function clearCommanderFromSeat(state: GameState, index: number): GameState {
  return setSeatCards(state, index, {});
}

/** Seat color sheet. When `textMatchesStroke`, the text uses the outline color. */
export function setSeatColors(
  state: GameState,
  index: number,
  stroke: RGB,
  text: RGB,
  textMatchesStroke: boolean,
): GameState {
  return produce(state, (s) => {
    if (inRange(s, index)) applyColorsInPlace(s.players[index], stroke, text, textMatchesStroke);
  });
}

/** The pace nudge was dismissed: the table counts as active again (Swift: recordTableCombatActivity). */
export function noteTableActivity(state: GameState, env: RulesEnv): GameState {
  return produce(state, (s) => markActivity(s, env));
}
