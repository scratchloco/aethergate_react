/**
 * Match recording and career stats. Ported from `RecordedMatchModels.swift`
 * (`MatchRecording`) and the career fields of `PlayerProfileModels.swift`.
 * See docs/blueprint/02-game-rules.md ("Recording a game") and 04-settings-and-data.md.
 *
 * Everything here is plain functions over a plain `MatchBook` (finished games plus
 * the stats they feed). The storage step (PR 3) loads the rows it needs into a book,
 * calls these, and writes the result back in one transaction.
 */
import { produce } from 'immer';

import { earlyEndFinishPlace, finishPlace, standingIndices, standingSides } from './elimination';
import { sideOf } from './teams';
import type { GameState } from './types';

// ---- Data shapes ----

/** How a recorded game ended. */
export type MatchResultKind =
  /** One player left; recorded automatically. */
  | 'lastStanding'
  /** The table reset before the end and picked the winner. */
  | 'chosenWinner'
  /** The table reset before the end and called it a draw. */
  | 'draw';

/** What the table chose in the "Who won?" popup when resetting an unfinished game. */
export type EarlyEndChoice =
  | { kind: 'winner'; seatIndex: number }
  | { kind: 'draw' }
  /** Reset without saving the game to history. */
  | { kind: 'skip' };

export type RecordedMatchSeat = {
  sortIndex: number;
  playerId: string;
  displayName: string;
  linkedProfileId?: string;
  commanderCardId?: string;
  commanderName?: string;
  startingLife: number;
  finalLife: number;
  toxicPoison: number;
  lostToCommanderDamage: boolean;
  lostToToxicPoison: boolean;
  /** 1 = winner, number of seats = first knocked out. Missing on very old rows. */
  finishPlace?: number;
};

export type RecordedMatch = {
  id: string;
  /** One record per game session. */
  sessionId: string;
  /** ms since epoch */
  startedAt: number;
  /** ms since epoch */
  endedAt: number;
  /** -1 for a draw. */
  winnerSeatIndex: number;
  /** `NO_WINNER_PLAYER_ID` for a draw. */
  winnerPlayerId: string;
  podGroupId?: string;
  /** `null` on rows saved before early endings existed; read it with `resultKindOf`. */
  resultKind: MatchResultKind | null;
  /** In seat order. */
  seats: RecordedMatchSeat[];
};

/** Career numbers kept on each player profile. Only recording changes them. */
export type CareerStats = {
  matchesPlayed: number;
  wins: number;
  losses: number;
  /** Sum of finish places; divide by `matchesWithPlacement` for the average. */
  sumFinishPlace: number;
  matchesWithPlacement: number;
};

/** Per player, per commander numbers. */
export type CommanderCareerStat = {
  /** `${profileId}|${cardId lowercased}` */
  key: string;
  profileId: string;
  commanderCardId: string;
  commanderName: string;
  gamesPlayed: number;
  /** This player won while playing this commander. */
  winsWith: number;
  /** This player lost while playing this commander. */
  lossesWith: number;
  /** This player lost to someone else playing this commander. */
  lossesTo: number;
};

/**
 * Finished games and the stats they feed.
 * `careers` has an entry for every saved player profile; seats linked to a profile
 * that is not in it (for example one deleted mid-game) are skipped, like the Swift app.
 */
export type MatchBook = {
  matches: RecordedMatch[];
  careers: Record<string, CareerStats>;
  commanderStats: Record<string, CommanderCareerStat>;
};

/** Placeholder winner id for draws; never matches a real seat. */
export const NO_WINNER_PLAYER_ID = '00000000-0000-0000-0000-000000000000';

export const UNKNOWN_COMMANDER = 'Unknown Commander';

/** What recording needs from outside, so tests can control it. */
export type RecordingEnv = {
  now: () => number;
  newId: () => string;
};

export function emptyMatchBook(): MatchBook {
  return { matches: [], careers: {}, commanderStats: {} };
}

export function emptyCareerStats(): CareerStats {
  return { matchesPlayed: 0, wins: 0, losses: 0, sumFinishPlace: 0, matchesWithPlacement: 0 };
}

export function commanderStatKey(profileId: string, commanderCardId: string): string {
  return `${profileId}|${commanderCardId.toLowerCase()}`;
}

/** Old rows without a result kind were all last player standing. */
export function resultKindOf(match: RecordedMatch): MatchResultKind {
  return match.resultKind ?? 'lastStanding';
}

export function isDrawMatch(match: RecordedMatch): boolean {
  return resultKindOf(match) === 'draw';
}

export function findMatchForSession(book: MatchBook, sessionId: string): RecordedMatch | undefined {
  return book.matches.find((m) => m.sessionId === sessionId);
}

// ---- Recording ----

export type RecordResult = {
  book: MatchBook;
  /** The new record, or undefined when nothing was saved. Fire `match_completed` when set. */
  recorded?: RecordedMatch;
};

export type RetractResult = {
  book: MatchBook;
  /** The record that was removed, or undefined when nothing changed. */
  retracted?: RecordedMatch;
};

/**
 * Saves the game when exactly one player (or Two-Headed Giant team) is left. At most once per
 * session. A team's winner seat is its first seat; both teammates count as winners.
 */
export function recordLastStandingIfNeeded(
  book: MatchBook,
  game: GameState,
  env: RecordingEnv,
): RecordResult {
  const standing = standingSides(game);
  if (standing.length !== 1) return { book };
  const winner = standing[0][0];
  return record(book, game, env, winner, 'lastStanding', (i) => finishPlace(game, i, winner));
}

/**
 * Saves an unfinished game the table is about to reset, with the winner they picked
 * or as a draw. Call before the reset so the record keeps this game's session and totals.
 * `skip` saves nothing. The winner must still be standing, and 2+ must be standing.
 */
export function recordEarlyEnd(
  book: MatchBook,
  game: GameState,
  choice: EarlyEndChoice,
  env: RecordingEnv,
): RecordResult {
  const standing = standingIndices(game);
  let winner: number | undefined;
  if (choice.kind === 'skip') return { book };
  if (choice.kind === 'winner') {
    if (!standing.includes(choice.seatIndex)) return { book };
    winner = choice.seatIndex;
  }
  if (standingSides(game).length < 2) return { book };
  return record(book, game, env, winner, winner === undefined ? 'draw' : 'chosenWinner', (i) =>
    earlyEndFinishPlace(game, i, winner),
  );
}

/**
 * Undoes a last-standing record when the same game is reopened (a mistaken knockout
 * was revived and 2+ players stand again). Stats roll back so the real ending can be
 * recorded. Early endings are saved with 2+ standing on purpose and are never retracted.
 */
export function retractIfMatchReopened(book: MatchBook, game: GameState): RetractResult {
  if (standingSides(game).length < 2) return { book };
  const existing = findMatchForSession(book, game.sessionId);
  if (!existing || resultKindOf(existing) !== 'lastStanding') return { book };

  const outcomes: SeatOutcome[] = [...existing.seats]
    .sort((a, b) => a.sortIndex - b.sortIndex)
    .map((seat) => ({
      profileId: seat.linkedProfileId,
      commanderCardId: seat.commanderCardId,
      commanderName: seat.commanderName,
      finishPlace: seat.finishPlace ?? 0,
      // A Two-Headed Giant team's winners both finished first.
      isWinner:
        seat.sortIndex === existing.winnerSeatIndex ||
        (existing.winnerSeatIndex >= 0 && seat.finishPlace === 1 && !isDrawMatch(existing)),
    }));
  const draw = isDrawMatch(existing);
  const next = produce(book, (b) => {
    applyCareerProgression(b, outcomes, draw, -1);
    applyCommanderCareerProgression(b, outcomes, draw, -1);
    b.matches = b.matches.filter((m) => m.id !== existing.id);
  });
  return { book: next, retracted: existing };
}

/** What the app runs after every change that might end the game: record, then retract. */
export function syncMatchRecord(
  book: MatchBook,
  game: GameState,
  env: RecordingEnv,
): RecordResult & RetractResult {
  const { book: afterRecord, recorded } = recordLastStandingIfNeeded(book, game, env);
  const { book: afterRetract, retracted } = retractIfMatchReopened(afterRecord, game);
  return { book: afterRetract, recorded, retracted };
}

// ---- Career caption (profile list rows and the profile editor) ----

/** Whole-percent win rate, or undefined with no games. */
export function careerWinRatePercent(stats: CareerStats): number | undefined {
  if (stats.matchesPlayed <= 0) return undefined;
  return Math.round((100 * stats.wins) / stats.matchesPlayed);
}

/** Average finish place (lower is better), or undefined with no placement data. */
export function careerAverageFinishPlace(stats: CareerStats): number | undefined {
  if (stats.matchesWithPlacement <= 0) return undefined;
  return stats.sumFinishPlace / stats.matchesWithPlacement;
}

/** "N games · W–L · avg place X.X"; empty with no games. */
export function careerSummaryCaption(stats: CareerStats): string {
  if (stats.matchesPlayed <= 0) return '';
  const parts = [`${stats.matchesPlayed} games`, `${stats.wins}–${stats.losses}`];
  const avg = careerAverageFinishPlace(stats);
  if (avg !== undefined) parts.push(`avg place ${avg.toFixed(1)}`);
  return parts.join(' · ');
}

// ---- Internals ----

type SeatOutcome = {
  profileId?: string;
  commanderCardId?: string;
  commanderName?: string;
  finishPlace: number;
  isWinner: boolean;
};

function record(
  book: MatchBook,
  game: GameState,
  env: RecordingEnv,
  winner: number | undefined,
  kind: MatchResultKind,
  placeOf: (index: number) => number,
): RecordResult {
  if (findMatchForSession(book, game.sessionId)) return { book };

  const winners = winner === undefined ? [] : sideOf(game, winner);
  const outcomes: SeatOutcome[] = [];
  const seats: RecordedMatchSeat[] = game.players.map((p, i) => {
    const place = placeOf(i);
    outcomes.push({
      profileId: p.linkedProfileId,
      commanderCardId: p.commander?.cardId,
      commanderName: p.commander?.name,
      finishPlace: place,
      isWinner: winners.includes(i),
    });
    return {
      sortIndex: i,
      playerId: p.id,
      displayName: p.name,
      linkedProfileId: p.linkedProfileId,
      commanderCardId: p.commander?.cardId,
      commanderName: p.commander?.name,
      startingLife: p.startingLife,
      finalLife: p.currentLife,
      toxicPoison: p.toxicPoison,
      lostToCommanderDamage: p.lostToCommanderDamage,
      lostToToxicPoison: p.lostToToxicPoison,
      finishPlace: place,
    };
  });

  const match: RecordedMatch = {
    id: env.newId(),
    sessionId: game.sessionId,
    startedAt: game.matchStartedAt,
    endedAt: env.now(),
    winnerSeatIndex: winner ?? -1,
    winnerPlayerId: winner === undefined ? NO_WINNER_PLAYER_ID : game.players[winner].id,
    podGroupId: game.activePodGroupId,
    resultKind: kind,
    seats,
  };

  const draw = winner === undefined;
  const next = produce(book, (b) => {
    b.matches.push(match);
    applyCareerProgression(b, outcomes, draw, 1);
    applyCommanderCareerProgression(b, outcomes, draw, 1);
  });
  return { book: next, recorded: match };
}

/** Adds `amount`, never going below zero. */
function bump(value: number, amount: number): number {
  return Math.max(0, value + amount);
}

/**
 * Once per unique linked profile at the table: played, finish place, placement count.
 * Not a draw: each winner's profile gets a win (two on a Two-Headed Giant team), every other
 * linked profile a loss (a guest winner still gives everyone else a loss).
 */
function applyCareerProgression(
  b: MatchBook,
  outcomes: SeatOutcome[],
  draw: boolean,
  sign: 1 | -1,
): void {
  const winnerProfileIds = new Set(outcomes.filter((o) => o.isWinner).map((o) => o.profileId));
  const seen = new Set<string>();
  for (const o of outcomes) {
    const pid = o.profileId;
    if (pid === undefined || seen.has(pid)) continue;
    seen.add(pid);
    const c = b.careers[pid];
    if (!c) continue;
    c.matchesPlayed = bump(c.matchesPlayed, sign);
    c.sumFinishPlace = bump(c.sumFinishPlace, sign * o.finishPlace);
    c.matchesWithPlacement = bump(c.matchesWithPlacement, sign);
    if (draw) continue;
    if (winnerProfileIds.has(pid)) c.wins = bump(c.wins, sign);
    else c.losses = bump(c.losses, sign);
  }
}

/**
 * Draw: each linked seat's commander counts a game played.
 * Otherwise: the winner's commander gets played + win; each losing linked seat gets
 * played + loss with their own commander, and a loss to the winner's commander.
 */
function applyCommanderCareerProgression(
  b: MatchBook,
  outcomes: SeatOutcome[],
  draw: boolean,
  sign: 1 | -1,
): void {
  if (draw) {
    for (const o of outcomes) {
      const cardId = trimmedNonEmpty(o.commanderCardId);
      if (o.profileId === undefined || cardId === undefined) continue;
      const stat = upsert(b, o.profileId, cardId, nameOrUnknown(o.commanderName));
      stat.gamesPlayed = bump(stat.gamesPlayed, sign);
    }
    return;
  }
  const winner = outcomes.find((o) => o.isWinner);
  if (!winner) return;
  const winnerCardId = trimmedNonEmpty(winner.commanderCardId);
  const winnerName = nameOrUnknown(winner.commanderName);

  for (const o of outcomes) {
    if (o.profileId === undefined) continue;
    const ownCardId = trimmedNonEmpty(o.commanderCardId);
    const ownName = nameOrUnknown(o.commanderName);

    if (o.isWinner) {
      if (ownCardId === undefined) continue;
      const stat = upsert(b, o.profileId, ownCardId, ownName);
      stat.gamesPlayed = bump(stat.gamesPlayed, sign);
      stat.winsWith = bump(stat.winsWith, sign);
      continue;
    }
    if (ownCardId !== undefined) {
      const stat = upsert(b, o.profileId, ownCardId, ownName);
      stat.gamesPlayed = bump(stat.gamesPlayed, sign);
      stat.lossesWith = bump(stat.lossesWith, sign);
    }
    if (winnerCardId !== undefined) {
      const lossTo = upsert(b, o.profileId, winnerCardId, winnerName);
      lossTo.lossesTo = bump(lossTo.lossesTo, sign);
    }
  }
}

function upsert(
  b: MatchBook,
  profileId: string,
  commanderCardId: string,
  commanderName: string,
): CommanderCareerStat {
  const key = commanderStatKey(profileId, commanderCardId);
  const existing = b.commanderStats[key];
  if (existing) {
    if (commanderName.trim() !== '') existing.commanderName = commanderName;
    return existing;
  }
  b.commanderStats[key] = {
    key,
    profileId,
    commanderCardId,
    commanderName,
    gamesPlayed: 0,
    winsWith: 0,
    lossesWith: 0,
    lossesTo: 0,
  };
  return b.commanderStats[key];
}

function trimmedNonEmpty(value: string | undefined): string | undefined {
  const t = value?.trim();
  return t ? t : undefined;
}

function nameOrUnknown(value: string | undefined): string {
  return trimmedNonEmpty(value) ?? UNKNOWN_COMMANDER;
}
