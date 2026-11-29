/**
 * TypeScript twins of the 10 Swift `MatchRecordingTests`
 * (AetherGateTests/MatchRecordingTests.swift), plus new edge cases.
 */
import { makeGame, testEnv } from '../__testUtils__/helpers';
import { isMatchUnfinished } from '../elimination';
import {
  adjustLife,
  applyCommanderToSeat,
  canRevive,
  resetToStartingLife,
  resignSeat,
  revive,
  setLinkedProfile,
} from '../game';
import {
  careerAverageFinishPlace,
  careerSummaryCaption,
  careerWinRatePercent,
  commanderStatKey,
  emptyCareerStats,
  emptyMatchBook,
  isDrawMatch,
  NO_WINNER_PLAYER_ID,
  recordEarlyEnd,
  recordLastStandingIfNeeded,
  retractIfMatchReopened,
  resultKindOf,
  syncMatchRecord,
  UNKNOWN_COMMANDER,
  type CareerStats,
  type MatchBook,
} from '../recording';
import type { GameState, RulesEnv, SeatCard } from '../types';

const ALICE = 'profile-alice';
const BOB = 'profile-bob';

function card(cardId: string, name: string): SeatCard {
  return { cardId, name, colorIdentity: [], keywords: [] };
}

/** 3-seat table: Alice (seat 0, "atraxa"), Bob (seat 1, "krenko"), guest seat 2. */
function makeFixture(): { env: RulesEnv; game: GameState; book: MatchBook } {
  const env = testEnv({ autoDeath: true });
  let game = makeGame(env, 3, 40);
  game = setLinkedProfile(game, 0, ALICE);
  game = applyCommanderToSeat(game, 0, card('atraxa', 'Atraxa'));
  game = setLinkedProfile(game, 1, BOB);
  game = applyCommanderToSeat(game, 1, card('krenko', 'Krenko'));
  const book = emptyMatchBook();
  book.careers[ALICE] = emptyCareerStats();
  book.careers[BOB] = emptyCareerStats();
  return { env, game, book };
}

function stat(book: MatchBook, profileId: string, cardId: string) {
  return book.commanderStats[commanderStatKey(profileId, cardId)];
}

const ZERO: CareerStats = emptyCareerStats();

describe('MatchRecordingTests (ported from Swift)', () => {
  test('finalize records once with finish places and career stats', () => {
    const f = makeFixture();
    let game = resignSeat(f.game, 2, f.env); // guest out first: 3rd
    let r = recordLastStandingIfNeeded(f.book, game, f.env);
    expect(r.recorded).toBeUndefined();
    game = resignSeat(game, 1, f.env); // Bob 2nd, Alice wins

    r = recordLastStandingIfNeeded(r.book, game, f.env);
    expect(r.recorded).toBeDefined();
    const again = recordLastStandingIfNeeded(r.book, game, f.env);
    expect(again.recorded).toBeUndefined(); // once per session
    const book = again.book;

    expect(book.matches).toHaveLength(1);
    const match = book.matches[0];
    expect(match.winnerSeatIndex).toBe(0);
    expect(match.seats.map((s) => s.finishPlace)).toEqual([1, 2, 3]);

    expect(book.careers[ALICE]).toEqual({
      matchesPlayed: 1,
      wins: 1,
      losses: 0,
      sumFinishPlace: 1,
      matchesWithPlacement: 1,
    });
    expect(book.careers[BOB]).toEqual({
      matchesPlayed: 1,
      wins: 0,
      losses: 1,
      sumFinishPlace: 2,
      matchesWithPlacement: 1,
    });

    expect(stat(book, ALICE, 'atraxa')).toMatchObject({ gamesPlayed: 1, winsWith: 1 });
    expect(stat(book, BOB, 'krenko')).toMatchObject({ gamesPlayed: 1, lossesWith: 1 });
    expect(stat(book, BOB, 'atraxa')).toMatchObject({ lossesTo: 1 });
  });

  test('revive retracts the record and restores stats, then records once again', () => {
    const f = makeFixture();
    let game = resignSeat(f.game, 2, f.env);
    game = resignSeat(game, 1, f.env);
    let book = recordLastStandingIfNeeded(f.book, game, f.env).book;
    expect(book.matches).toHaveLength(1);

    // Nothing to retract while only one player is standing.
    expect(retractIfMatchReopened(book, game).retracted).toBeUndefined();

    // Mistaken kill: revive Bob, two standing.
    const bobSeatId = game.players[1].id;
    expect(canRevive(game, bobSeatId)).toBe(true);
    game = revive(game, bobSeatId, f.env);
    expect(game.victory).toBeUndefined();

    const r = retractIfMatchReopened(book, game);
    expect(r.retracted).toBeDefined();
    book = r.book;
    expect(book.matches).toHaveLength(0);
    expect(book.careers[ALICE]).toEqual(ZERO);
    expect(book.careers[BOB]).toEqual(ZERO);
    for (const s of Object.values(book.commanderStats)) {
      expect(s).toMatchObject({ gamesPlayed: 0, winsWith: 0, lossesWith: 0, lossesTo: 0 });
    }
    expect(retractIfMatchReopened(book, game).retracted).toBeUndefined(); // nothing left

    // Real ending: Alice goes out this time, Bob wins.
    game = resignSeat(game, 0, f.env);
    const rec = recordLastStandingIfNeeded(book, game, f.env);
    expect(rec.recorded).toBeDefined();
    expect(recordLastStandingIfNeeded(rec.book, game, f.env).recorded).toBeUndefined();
    book = rec.book;
    expect(book.matches).toHaveLength(1);
    expect(book.matches[0].winnerSeatIndex).toBe(1);

    expect(book.careers[BOB]).toMatchObject({ matchesPlayed: 1, wins: 1, sumFinishPlace: 1 });
    expect(book.careers[ALICE]).toMatchObject({ matchesPlayed: 1, losses: 1, sumFinishPlace: 2 });
  });

  // MARK: Early end (reset before the game is over)

  test('untouched game is not unfinished', () => {
    const f = makeFixture();
    expect(isMatchUnfinished(f.game)).toBe(false);
    let game = adjustLife(f.game, 1, -3, f.env);
    expect(isMatchUnfinished(game)).toBe(true);
    game = resignSeat(game, 2, f.env);
    game = resignSeat(game, 1, f.env);
    expect(isMatchUnfinished(game)).toBe(false); // one left: already finished
  });

  test('chosen winner records places and career stats', () => {
    const f = makeFixture();
    let game = adjustLife(f.game, 1, -10, f.env);
    game = adjustLife(game, 2, -4, f.env);

    const choice = { kind: 'winner', seatIndex: 1 } as const;
    const r = recordEarlyEnd(f.book, game, choice, f.env);
    expect(r.recorded).toBeDefined();
    expect(recordEarlyEnd(r.book, game, choice, f.env).recorded).toBeUndefined();
    const book = r.book;

    const match = book.matches[0];
    expect(resultKindOf(match)).toBe('chosenWinner');
    expect(isDrawMatch(match)).toBe(false);
    expect(match.winnerSeatIndex).toBe(1);
    expect(match.winnerPlayerId).toBe(game.players[1].id);
    // Winner first; others still standing tie for second.
    expect(match.seats.map((s) => s.finishPlace)).toEqual([2, 1, 2]);
    expect(match.seats.map((s) => s.finalLife)).toEqual([40, 30, 36]);

    expect(book.careers[BOB]).toMatchObject({ wins: 1, losses: 0, sumFinishPlace: 1 });
    expect(book.careers[ALICE]).toMatchObject({ matchesPlayed: 1, losses: 1, sumFinishPlace: 2 });

    expect(stat(book, BOB, 'krenko').winsWith).toBe(1);
    expect(stat(book, ALICE, 'atraxa').lossesWith).toBe(1);
    expect(stat(book, ALICE, 'krenko').lossesTo).toBe(1);
  });

  test('chosen winner keeps elimination order for knocked-out seats', () => {
    const f = makeFixture();
    const game = resignSeat(f.game, 2, f.env); // guest out first: 3rd of 3
    const { book } = recordEarlyEnd(f.book, game, { kind: 'winner', seatIndex: 0 }, f.env);
    expect(book.matches[0].seats.map((s) => s.finishPlace)).toEqual([1, 2, 3]);
  });

  test('cannot pick an eliminated winner', () => {
    const f = makeFixture();
    const game = resignSeat(f.game, 1, f.env);
    const r = recordEarlyEnd(f.book, game, { kind: 'winner', seatIndex: 1 }, f.env);
    expect(r.recorded).toBeUndefined();
    expect(r.book.matches).toHaveLength(0);
  });

  test('draw records no winner and no wins or losses', () => {
    const f = makeFixture();
    let game = resignSeat(f.game, 2, f.env); // guest out first: 3rd
    game = adjustLife(game, 0, -5, f.env);

    const r = recordEarlyEnd(f.book, game, { kind: 'draw' }, f.env);
    expect(r.recorded).toBeDefined();
    const book = r.book;
    const match = book.matches[0];
    expect(isDrawMatch(match)).toBe(true);
    expect(match.winnerSeatIndex).toBe(-1);
    expect(match.winnerPlayerId).toBe(NO_WINNER_PLAYER_ID);
    expect(match.seats.some((s) => s.playerId === match.winnerPlayerId)).toBe(false);
    // Players still standing tie for first.
    expect(match.seats.map((s) => s.finishPlace)).toEqual([1, 1, 3]);

    for (const pid of [ALICE, BOB]) {
      expect(book.careers[pid]).toEqual({
        matchesPlayed: 1,
        wins: 0,
        losses: 0,
        sumFinishPlace: 1,
        matchesWithPlacement: 1,
      });
    }
    expect(stat(book, ALICE, 'atraxa')).toMatchObject({
      gamesPlayed: 1,
      winsWith: 0,
      lossesWith: 0,
    });
    expect(stat(book, BOB, 'atraxa')).toBeUndefined(); // no loss-to rows in a draw
  });

  test('skip records nothing', () => {
    const f = makeFixture();
    const game = adjustLife(f.game, 0, -5, f.env);
    const r = recordEarlyEnd(f.book, game, { kind: 'skip' }, f.env);
    expect(r.recorded).toBeUndefined();
    expect(r.book.matches).toHaveLength(0);
    expect(r.book.careers[ALICE]).toEqual(ZERO);
    expect(r.book.careers[BOB]).toEqual(ZERO);
  });

  test('early end is not retracted and reset starts a fresh session', () => {
    const f = makeFixture();
    let game = adjustLife(f.game, 0, -5, f.env);
    const endedSession = game.sessionId;
    let book = recordEarlyEnd(f.book, game, { kind: 'winner', seatIndex: 0 }, f.env).book;

    // 2+ still standing, which would retract a last-standing record.
    expect(retractIfMatchReopened(book, game).retracted).toBeUndefined();
    expect(book.matches).toHaveLength(1);

    game = resetToStartingLife(game, f.env);
    expect(game.sessionId).not.toBe(endedSession);
    expect(isMatchUnfinished(game)).toBe(false);
    expect(recordLastStandingIfNeeded(book, game, f.env).recorded).toBeUndefined();
    const r = retractIfMatchReopened(book, game);
    expect(r.retracted).toBeUndefined();
    book = r.book;
    expect(book.matches).toHaveLength(1);
    expect(book.matches[0].sessionId).toBe(endedSession);
    expect(book.careers[ALICE].wins).toBe(1);
  });

  test('legacy row without result kind reads as last standing', () => {
    const f = makeFixture();
    let game = resignSeat(f.game, 2, f.env);
    game = resignSeat(game, 1, f.env);
    const { book } = recordLastStandingIfNeeded(f.book, game, f.env);
    const match = book.matches[0];
    expect(resultKindOf(match)).toBe('lastStanding');
    const legacy = { ...match, resultKind: null };
    expect(resultKindOf(legacy)).toBe('lastStanding');
    expect(isDrawMatch(legacy)).toBe(false);
  });
});

describe('match recording edge cases (new)', () => {
  test('saved fields match the table at the end', () => {
    const f = makeFixture();
    let game: GameState = { ...f.game, activePodGroupId: 'pod-1' };
    game = adjustLife(game, 1, -7, f.env);
    game = resignSeat(game, 2, f.env);
    game = resignSeat(game, 1, f.env);
    const { recorded } = recordLastStandingIfNeeded(f.book, game, f.env);
    expect(recorded).toMatchObject({
      sessionId: game.sessionId,
      startedAt: game.matchStartedAt,
      winnerPlayerId: game.players[0].id,
      podGroupId: 'pod-1',
      resultKind: 'lastStanding',
    });
    expect(recorded!.endedAt).toBeGreaterThan(game.matchStartedAt);
    expect(recorded!.seats[0]).toEqual({
      sortIndex: 0,
      playerId: game.players[0].id,
      displayName: game.players[0].name,
      linkedProfileId: ALICE,
      commanderCardId: 'atraxa',
      commanderName: 'Atraxa',
      startingLife: 40,
      finalLife: 40,
      toxicPoison: 0,
      lostToCommanderDamage: false,
      lostToToxicPoison: false,
      finishPlace: 1,
    });
    expect(recorded!.seats[2].linkedProfileId).toBeUndefined();
  });

  test('recording does not change the book passed in', () => {
    const f = makeFixture();
    let game = resignSeat(f.game, 2, f.env);
    game = resignSeat(game, 1, f.env);
    const before = JSON.stringify(f.book);
    recordLastStandingIfNeeded(f.book, game, f.env);
    expect(JSON.stringify(f.book)).toBe(before);
  });

  test('a guest winner still gives every linked player a loss', () => {
    const f = makeFixture();
    let game = resignSeat(f.game, 0, f.env);
    game = resignSeat(game, 1, f.env);
    const { book } = recordLastStandingIfNeeded(f.book, game, f.env);
    expect(book.matches[0].winnerSeatIndex).toBe(2);
    expect(book.careers[ALICE]).toMatchObject({ wins: 0, losses: 1, sumFinishPlace: 3 });
    expect(book.careers[BOB]).toMatchObject({ wins: 0, losses: 1, sumFinishPlace: 2 });
    // Guest had no commander: no loss-to rows, but own commanders count a loss.
    expect(stat(book, ALICE, 'atraxa').lossesWith).toBe(1);
    expect(Object.values(book.commanderStats).every((s) => s.lossesTo === 0)).toBe(true);
  });

  test('a profile on two seats counts once', () => {
    const f = makeFixture();
    let game = setLinkedProfile(f.game, 2, ALICE);
    game = resignSeat(game, 2, f.env);
    game = resignSeat(game, 1, f.env);
    const { book } = recordLastStandingIfNeeded(f.book, game, f.env);
    expect(book.careers[ALICE]).toMatchObject({ matchesPlayed: 1, wins: 1, losses: 0 });
  });

  test('seats linked to an unknown profile are skipped', () => {
    const f = makeFixture();
    let game = setLinkedProfile(f.game, 2, 'profile-deleted');
    game = resignSeat(game, 2, f.env);
    game = resignSeat(game, 1, f.env);
    const { book } = recordLastStandingIfNeeded(f.book, game, f.env);
    expect(book.careers['profile-deleted']).toBeUndefined();
    expect(book.matches[0].seats[2].linkedProfileId).toBe('profile-deleted');
  });

  test('commander keys ignore case, names refresh, blank names become Unknown Commander', () => {
    const f = makeFixture();
    f.book.commanderStats[commanderStatKey(ALICE, 'atraxa')] = {
      key: commanderStatKey(ALICE, 'atraxa'),
      profileId: ALICE,
      commanderCardId: 'atraxa',
      commanderName: 'Old Name',
      gamesPlayed: 2,
      winsWith: 1,
      lossesWith: 1,
      lossesTo: 0,
    };
    let game = applyCommanderToSeat(f.game, 0, card('ATRAXA', 'Atraxa, Praetors’ Voice'));
    game = applyCommanderToSeat(game, 1, card('krenko', '   '));
    game = resignSeat(game, 2, f.env);
    game = resignSeat(game, 0, f.env);
    const { book } = recordLastStandingIfNeeded(f.book, game, f.env);
    expect(commanderStatKey(ALICE, 'ATRAXA')).toBe(`${ALICE}|atraxa`);
    expect(stat(book, ALICE, 'atraxa')).toMatchObject({
      commanderName: 'Atraxa, Praetors’ Voice',
      gamesPlayed: 3,
      lossesWith: 2,
    });
    expect(stat(book, BOB, 'krenko')).toMatchObject({
      commanderName: UNKNOWN_COMMANDER,
      winsWith: 1,
    });
    expect(stat(book, ALICE, 'krenko')).toMatchObject({
      commanderName: UNKNOWN_COMMANDER,
      lossesTo: 1,
    });
  });

  test('rolling back never drops a number below zero', () => {
    const f = makeFixture();
    let game = resignSeat(f.game, 2, f.env);
    game = resignSeat(game, 1, f.env);
    let book = recordLastStandingIfNeeded(f.book, game, f.env).book;
    // Simulate numbers that were lower than this game added (for example an old reset).
    book = { ...book, careers: { ...book.careers, [ALICE]: emptyCareerStats() } };
    game = revive(game, game.players[1].id, f.env);
    book = retractIfMatchReopened(book, game).book;
    expect(book.careers[ALICE]).toEqual(ZERO);
  });

  test('retracting an old row without finish places still rolls back the counts', () => {
    const f = makeFixture();
    let game = resignSeat(f.game, 2, f.env);
    game = resignSeat(game, 1, f.env);
    let book = recordLastStandingIfNeeded(f.book, game, f.env).book;
    book = {
      ...book,
      matches: book.matches.map((m) => ({
        ...m,
        resultKind: null,
        seats: m.seats.map((s) => ({ ...s, finishPlace: undefined })),
      })),
    };
    game = revive(game, game.players[1].id, f.env);
    const r = retractIfMatchReopened(book, game);
    expect(r.retracted).toBeDefined();
    expect(r.book.careers[ALICE]).toMatchObject({ matchesPlayed: 0, wins: 0, sumFinishPlace: 1 });
  });

  test('early end needs two standing', () => {
    const f = makeFixture();
    let game = resignSeat(f.game, 2, f.env);
    game = resignSeat(game, 1, f.env);
    expect(recordEarlyEnd(f.book, game, { kind: 'draw' }, f.env).recorded).toBeUndefined();
    expect(
      recordEarlyEnd(f.book, game, { kind: 'winner', seatIndex: 0 }, f.env).recorded,
    ).toBeUndefined();
  });

  test('sync records, then retracts after a revive', () => {
    const f = makeFixture();
    let game = resignSeat(f.game, 2, f.env);
    let r = syncMatchRecord(f.book, game, f.env);
    expect(r.recorded).toBeUndefined();
    expect(r.retracted).toBeUndefined();
    game = resignSeat(game, 1, f.env);
    r = syncMatchRecord(r.book, game, f.env);
    expect(r.recorded).toBeDefined();
    game = revive(game, game.players[1].id, f.env);
    r = syncMatchRecord(r.book, game, f.env);
    expect(r.retracted).toBeDefined();
    expect(r.book.matches).toHaveLength(0);
  });
});

describe('career caption (new)', () => {
  test('empty with no games', () => {
    expect(careerSummaryCaption(ZERO)).toBe('');
    expect(careerWinRatePercent(ZERO)).toBeUndefined();
    expect(careerAverageFinishPlace(ZERO)).toBeUndefined();
  });

  test('games, record and average place', () => {
    const s: CareerStats = {
      matchesPlayed: 3,
      wins: 2,
      losses: 1,
      sumFinishPlace: 5,
      matchesWithPlacement: 3,
    };
    expect(careerSummaryCaption(s)).toBe('3 games · 2–1 · avg place 1.7');
    expect(careerWinRatePercent(s)).toBe(67);
  });

  test('average is left out without placement data', () => {
    const s: CareerStats = { ...ZERO, matchesPlayed: 2, wins: 1, losses: 1 };
    expect(careerSummaryCaption(s)).toBe('2 games · 1–1');
    expect(careerWinRatePercent(s)).toBe(50);
  });
});
