/**
 * Finished games and career stats on the phone. Ported from `RecordedMatchModels.swift`.
 *
 * The math lives in `rules/recording.ts`. Here we load the rows it needs into a
 * `MatchBook`, run it, and write back what changed, all in one transaction, so a
 * game and its stats are saved together or not at all.
 */
import { asc, desc, eq, inArray } from 'drizzle-orm';

import {
  recordEarlyEnd as recordEarlyEndInBook,
  syncMatchRecord as syncMatchRecordInBook,
  type CareerStats,
  type CommanderCareerStat,
  type EarlyEndChoice,
  type GameState,
  type MatchBook,
  type MatchResultKind,
  type RecordedMatch,
  type RecordingEnv,
} from '../rules';
import type { AppDb } from './db';
import {
  commanderCareerStats,
  playerProfiles,
  recordedMatches,
  recordedMatchSeats,
} from './schema';

type Tx = Parameters<Parameters<AppDb['transaction']>[0]>[0];
type Reader = AppDb | Tx;

const RESULT_KINDS: readonly MatchResultKind[] = ['lastStanding', 'chosenWinner', 'draw'];

// ---- Reading ----

function readMatches(db: Reader, rows: (typeof recordedMatches.$inferSelect)[]): RecordedMatch[] {
  if (rows.length === 0) return [];
  const seats = db
    .select()
    .from(recordedMatchSeats)
    .where(
      inArray(
        recordedMatchSeats.matchId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(recordedMatchSeats.sortIndex))
    .all();
  return rows.map((r) => ({
    id: r.id,
    sessionId: r.sessionId,
    startedAt: r.startedAt,
    endedAt: r.endedAt,
    winnerSeatIndex: r.winnerSeatIndex,
    winnerPlayerId: r.winnerPlayerId,
    podGroupId: r.podGroupId ?? undefined,
    resultKind: RESULT_KINDS.includes(r.resultKind as MatchResultKind)
      ? (r.resultKind as MatchResultKind)
      : null,
    seats: seats
      .filter((s) => s.matchId === r.id)
      .map((s) => ({
        sortIndex: s.sortIndex,
        playerId: s.playerId,
        displayName: s.displayName,
        linkedProfileId: s.linkedProfileId ?? undefined,
        commanderCardId: s.commanderCardId ?? undefined,
        commanderName: s.commanderName ?? undefined,
        startingLife: s.startingLife,
        finalLife: s.finalLife,
        toxicPoison: s.toxicPoison,
        lostToCommanderDamage: s.lostToCommanderDamage,
        lostToToxicPoison: s.lostToToxicPoison,
        finishPlace: s.finishPlace ?? undefined,
      })),
  }));
}

/** Game History: every finished game, newest first. */
export function listMatches(db: AppDb): RecordedMatch[] {
  const rows = db.select().from(recordedMatches).orderBy(desc(recordedMatches.endedAt)).all();
  return readMatches(db, rows);
}

export function getMatch(db: AppDb, id: string): RecordedMatch | undefined {
  const rows = db.select().from(recordedMatches).where(eq(recordedMatches.id, id)).all();
  return readMatches(db, rows)[0];
}

export function countMatches(db: AppDb): number {
  return db.select({ id: recordedMatches.id }).from(recordedMatches).all().length;
}

/** A player's commander rows ("Your commanders", "Commanders you lost to"), A to Z. */
export function listCommanderStats(db: AppDb, profileId: string): CommanderCareerStat[] {
  return db
    .select()
    .from(commanderCareerStats)
    .where(eq(commanderCareerStats.profileId, profileId))
    .orderBy(asc(commanderCareerStats.commanderName))
    .all();
}

/** Loads just what recording needs for one game: its record (if any), every career, every commander stat. */
function loadBookForSession(tx: Reader, sessionId: string): MatchBook {
  const matchRows = tx
    .select()
    .from(recordedMatches)
    .where(eq(recordedMatches.sessionId, sessionId))
    .all();
  const careers: Record<string, CareerStats> = {};
  for (const p of tx.select().from(playerProfiles).all()) {
    careers[p.id] = {
      matchesPlayed: p.careerMatchesPlayed,
      wins: p.careerWins,
      losses: p.careerLosses,
      sumFinishPlace: p.careerSumFinishPlace,
      matchesWithPlacement: p.careerMatchesWithPlacement,
    };
  }
  const commanderStats: Record<string, CommanderCareerStat> = {};
  for (const s of tx.select().from(commanderCareerStats).all()) commanderStats[s.key] = s;
  return { matches: readMatches(tx, matchRows), careers, commanderStats };
}

// ---- Writing ----

function sameCareer(a: CareerStats, b: CareerStats): boolean {
  return (
    a.matchesPlayed === b.matchesPlayed &&
    a.wins === b.wins &&
    a.losses === b.losses &&
    a.sumFinishPlace === b.sumFinishPlace &&
    a.matchesWithPlacement === b.matchesWithPlacement
  );
}

function sameCommanderStat(a: CommanderCareerStat, b: CommanderCareerStat): boolean {
  return (
    a.commanderName === b.commanderName &&
    a.gamesPlayed === b.gamesPlayed &&
    a.winsWith === b.winsWith &&
    a.lossesWith === b.lossesWith &&
    a.lossesTo === b.lossesTo
  );
}

function insertMatch(tx: Tx, m: RecordedMatch): void {
  tx.insert(recordedMatches)
    .values({
      id: m.id,
      sessionId: m.sessionId,
      startedAt: m.startedAt,
      endedAt: m.endedAt,
      winnerSeatIndex: m.winnerSeatIndex,
      winnerPlayerId: m.winnerPlayerId,
      podGroupId: m.podGroupId ?? null,
      resultKind: m.resultKind,
    })
    .run();
  if (m.seats.length === 0) return;
  tx.insert(recordedMatchSeats)
    .values(
      m.seats.map((s) => ({
        matchId: m.id,
        sortIndex: s.sortIndex,
        playerId: s.playerId,
        displayName: s.displayName,
        linkedProfileId: s.linkedProfileId ?? null,
        commanderCardId: s.commanderCardId ?? null,
        commanderName: s.commanderName ?? null,
        startingLife: s.startingLife,
        finalLife: s.finalLife,
        toxicPoison: s.toxicPoison,
        lostToCommanderDamage: s.lostToCommanderDamage,
        lostToToxicPoison: s.lostToToxicPoison,
        finishPlace: s.finishPlace ?? null,
      })),
    )
    .run();
}

/** Writes the difference between two books. */
function writeBookChanges(tx: Tx, before: MatchBook, after: MatchBook): void {
  const beforeIds = new Set(before.matches.map((m) => m.id));
  const afterIds = new Set(after.matches.map((m) => m.id));
  for (const m of before.matches) {
    if (!afterIds.has(m.id)) tx.delete(recordedMatches).where(eq(recordedMatches.id, m.id)).run();
  }
  for (const m of after.matches) {
    if (!beforeIds.has(m.id)) insertMatch(tx, m);
  }
  for (const [id, c] of Object.entries(after.careers)) {
    const old = before.careers[id];
    if (old && sameCareer(old, c)) continue;
    tx.update(playerProfiles)
      .set({
        careerMatchesPlayed: c.matchesPlayed,
        careerWins: c.wins,
        careerLosses: c.losses,
        careerSumFinishPlace: c.sumFinishPlace,
        careerMatchesWithPlacement: c.matchesWithPlacement,
      })
      .where(eq(playerProfiles.id, id))
      .run();
  }
  for (const [key, s] of Object.entries(after.commanderStats)) {
    const old = before.commanderStats[key];
    if (old && sameCommanderStat(old, s)) continue;
    tx.insert(commanderCareerStats)
      .values({ ...s })
      .onConflictDoUpdate({
        target: commanderCareerStats.key,
        set: {
          commanderName: s.commanderName,
          gamesPlayed: s.gamesPlayed,
          winsWith: s.winsWith,
          lossesWith: s.lossesWith,
          lossesTo: s.lossesTo,
        },
      })
      .run();
  }
}

export type SyncOutcome = { recorded?: RecordedMatch; retracted?: RecordedMatch };

/**
 * Run after every change that might end the game (when `matchLifecycleTick` moves):
 * saves the game once one player is left, and takes it back if a revive reopens it.
 */
export function syncMatchRecord(db: AppDb, game: GameState, env: RecordingEnv): SyncOutcome {
  return db.transaction((tx) => {
    const before = loadBookForSession(tx, game.sessionId);
    const { book, recorded, retracted } = syncMatchRecordInBook(before, game, env);
    if (recorded || retracted) writeBookChanges(tx, before, book);
    return { recorded, retracted };
  });
}

/** "Who won?" when resetting an unfinished game: save it with the picked winner, as a draw, or not at all. */
export function recordEarlyEnd(
  db: AppDb,
  game: GameState,
  choice: EarlyEndChoice,
  env: RecordingEnv,
): RecordedMatch | undefined {
  return db.transaction((tx) => {
    const before = loadBookForSession(tx, game.sessionId);
    const { book, recorded } = recordEarlyEndInBook(before, game, choice, env);
    if (recorded) writeBookChanges(tx, before, book);
    return recorded;
  });
}
