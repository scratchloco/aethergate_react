/**
 * Step 12: Two-Headed Giant, official rules only (CR 810, 704.6, 903.10a).
 * Teams are seats 0+1, 2+3 (and 4+5): shared life from 30, shared poison (15 loses), commander
 * damage per player, and a team wins and loses together.
 */
import { dealCommanderDamage, setPoison, testEnv } from '../__testUtils__/helpers';
import {
  confirmCommanderDamage,
  openCommanderDamageOutMode,
  adjustCommanderDamageDraft,
} from '../commanderDamage';
import { finishPlace, isEliminated, isMatchUnfinished, standingSides } from '../elimination';
import {
  adjustLife,
  applyGameSetup,
  canRevive,
  confirmPendingDeath,
  createGame,
  resetToStartingLife,
  resignSeat,
  revive,
  setTwoHeadedGiant,
  swapPlayers,
} from '../game';
import { tableLayout, tableLayoutFor } from '../layout';
import { noteLifeChanges } from '../lifeLog';
import {
  emptyMatchBook,
  recordEarlyEnd,
  recordLastStandingIfNeeded,
  syncMatchRecord,
} from '../recording';
import { isResumable, restoreGame, serializeGame } from '../savedGame';
import {
  isTwoHeadedGiant,
  sides,
  supportsTwoHeadedGiant,
  TEAM_POISON_LETHAL,
  TWO_HEADED_GIANT_LIFE,
} from '../teams';
import type { GameState, RulesEnv } from '../types';

function teamGame(env: RulesEnv, players = 4): GameState {
  return createGame(env, { playerCount: players, twoHeadedGiant: true });
}

const lives = (g: GameState) => g.players.map((p) => p.currentLife);
const poisons = (g: GameState) => g.players.map((p) => p.toxicPoison);

describe('Two-Headed Giant setup', () => {
  test('only 4 or 6 seats', () => {
    expect([2, 3, 4, 5, 6].map(supportsTwoHeadedGiant)).toEqual([false, false, true, false, true]);
    const env = testEnv();
    const five = createGame(env, { playerCount: 5, twoHeadedGiant: true });
    expect(isTwoHeadedGiant(five)).toBe(false);
    expect(five.players[0].startingLife).toBe(40);
  });

  test('neighbors pair into teams that start at 30 (CR 810.4)', () => {
    const env = testEnv();
    const g = teamGame(env, 6);
    expect(sides(g)).toEqual([
      [0, 1],
      [2, 3],
      [4, 5],
    ]);
    expect(lives(g)).toEqual(Array(6).fill(TWO_HEADED_GIANT_LIFE));
    expect(g.twoHeadedGiant).toEqual({ life: [30, 30, 30], poison: [0, 0, 0] });
  });

  test('the toggle restarts the match on the same seats, and turning it off goes back to 40', () => {
    const env = testEnv();
    let g = createGame(env, { playerCount: 4 });
    g = adjustLife(g, 0, -7, env);
    const names = g.players.map((p) => p.name);
    const on = setTwoHeadedGiant(g, true, env);
    expect(isTwoHeadedGiant(on)).toBe(true);
    expect(on.sessionId).not.toBe(g.sessionId);
    expect(on.players.map((p) => p.name)).toEqual(names);
    expect(lives(on)).toEqual([30, 30, 30, 30]);
    const off = setTwoHeadedGiant(on, false, env);
    expect(isTwoHeadedGiant(off)).toBe(false);
    expect(lives(off)).toEqual([40, 40, 40, 40]);
  });

  test('the toggle does nothing at 5 seats', () => {
    const env = testEnv();
    const g = createGame(env, { playerCount: 5 });
    expect(setTwoHeadedGiant(g, true, env)).toBe(g);
  });

  test('restart and rematch keep the teams at 30; resizing to 5 ends Two-Headed Giant', () => {
    const env = testEnv();
    let g = adjustLife(teamGame(env), 2, -9, env);
    const rematch = resetToStartingLife(g, env);
    expect(isTwoHeadedGiant(rematch)).toBe(true);
    expect(lives(rematch)).toEqual([30, 30, 30, 30]);
    g = applyGameSetup(g, 4, g.players[0].startingLife, env);
    expect(isTwoHeadedGiant(g)).toBe(true);
    expect(lives(g)).toEqual([30, 30, 30, 30]);
    expect(isTwoHeadedGiant(applyGameSetup(g, 5, 40, env))).toBe(false);
  });

  test('saves and resumes as Two-Headed Giant', () => {
    const env = testEnv();
    const g = adjustLife(teamGame(env), 0, -4, env);
    const back = restoreGame(serializeGame(g));
    expect(back?.twoHeadedGiant).toEqual({ life: [26, 30], poison: [0, 0] });
  });
});

describe('shared life (CR 810.9)', () => {
  test('a change on either teammate moves the team total, shown on both seats', () => {
    const env = testEnv();
    let g = adjustLife(teamGame(env), 0, -3, env);
    g = adjustLife(g, 1, -2, env);
    expect(lives(g)).toEqual([25, 25, 30, 30]);
    g = adjustLife(g, 1, 4, env);
    expect(lives(g)).toEqual([29, 29, 30, 30]);
  });

  test('commander damage to both opponents adds up on their shared total', () => {
    const env = testEnv();
    let g = openCommanderDamageOutMode(teamGame(env), 0);
    g = adjustCommanderDamageDraft(g, 2, 0, 5);
    g = adjustCommanderDamageDraft(g, 3, 0, 4);
    g = confirmCommanderDamage(g, env);
    expect(lives(g)).toEqual([30, 30, 21, 21]);
  });

  test('team at 0 loses together, both can be revived, and revive brings both back', () => {
    const env = testEnv({ autoDeath: true });
    let g = adjustLife(teamGame(env), 0, -30, env);
    expect(g.players.map(isEliminated)).toEqual([true, true, false, false]);
    expect(canRevive(g, g.players[0].id)).toBe(true);
    expect(canRevive(g, g.players[1].id)).toBe(true);
    expect(g.deathQuips[g.players[1].id]).toBeDefined();
    g = revive(g, g.players[1].id, env);
    expect(lives(g)).toEqual([30, 30, 30, 30]);
    expect(g.players.map(isEliminated)).toEqual([false, false, false, false]);
    expect(canRevive(g, g.players[0].id)).toBe(false);
  });

  test('damage to both opponents that only kills as a team still gets a revive point', () => {
    const env = testEnv({ autoDeath: true });
    let g = adjustLife(teamGame(env), 2, -22, env);
    g = openCommanderDamageOutMode(g, 0);
    g = adjustCommanderDamageDraft(g, 2, 0, 5);
    g = adjustCommanderDamageDraft(g, 3, 0, 5);
    g = confirmCommanderDamage(g, env);
    expect(lives(g)).toEqual([30, 30, -2, -2]);
    expect(canRevive(g, g.players[2].id)).toBe(true);
    expect(canRevive(g, g.players[3].id)).toBe(true);
  });

  test('with Auto-death off, the whole team is asked "Did you Die?" and confirms together', () => {
    const env = testEnv({ autoDeath: false });
    let g = adjustLife(teamGame(env), 0, -30, env);
    expect(g.players.map((p) => p.deathConfirmationPending)).toEqual([true, true, false, false]);
    expect(standingSides(g)).toHaveLength(2);
    g = confirmPendingDeath(g, g.players[1].id, env);
    expect(g.players.map(isEliminated)).toEqual([true, true, false, false]);
    expect(canRevive(g, g.players[0].id)).toBe(true);
  });

  test('gaining life back cancels "Did you Die?" for both teammates', () => {
    const env = testEnv({ autoDeath: false });
    let g = adjustLife(teamGame(env), 0, -30, env);
    g = adjustLife(g, 1, 3, env);
    expect(g.players.map((p) => p.deathConfirmationPending)).toEqual([false, false, false, false]);
    expect(lives(g)).toEqual([3, 3, 30, 30]);
  });

  test('a concession takes the team out (CR 810.8b)', () => {
    const env = testEnv();
    const g = resignSeat(teamGame(env), 3, env);
    expect(g.players.map(isEliminated)).toEqual([false, false, true, true]);
    expect(g.victory?.playerName).toBe('Player 1 & Player 2');
  });
});

describe('shared poison (CR 810.10, 704.6b)', () => {
  test('poison is shared and 10 is not lethal for a team', () => {
    const env = testEnv();
    let g = setPoison(teamGame(env), env, 0, 6);
    g = setPoison(g, env, 1, 10);
    expect(poisons(g)).toEqual([10, 10, 0, 0]);
    expect(g.players.some((p) => p.deathConfirmationPending || isEliminated(p))).toBe(false);
  });

  test('15 team poison asks "Did you Die?" of both, and both lose', () => {
    const env = testEnv();
    let g = setPoison(teamGame(env), env, 2, TEAM_POISON_LETHAL);
    expect(g.players.map((p) => p.deathConfirmationPending)).toEqual([false, false, true, true]);
    g = confirmPendingDeath(g, g.players[2].id, env);
    expect(g.players.map((p) => p.lostToToxicPoison)).toEqual([false, false, true, true]);
    expect(g.victory?.seatIndex).toBe(0);
  });
});

describe('commander damage stays per player (CR 903.10a, 810.8a)', () => {
  test('21 from one commander to one player takes the whole team out', () => {
    const env = testEnv();
    let g = dealCommanderDamage(teamGame(env), env, 0, 2, 21);
    // Shared life is 9, but 21 to one player is a loss for them, so the team asks.
    expect(lives(g)).toEqual([30, 30, 9, 9]);
    expect(g.players[2].deathConfirmationPending).toBe(true);
    g = confirmPendingDeath(g, g.players[2].id, env);
    expect(g.players[2].lostToCommanderDamage).toBe(true);
    expect(g.players[3].lostToCommanderDamage).toBe(false);
    expect(g.players[3].lostWithTeam).toBe(true);
    expect(g.players.map(isEliminated)).toEqual([false, false, true, true]);
    // A teammate out with the team can't be tapped back in.
    expect(adjustLife(g, 3, 5, env)).toBe(g);
  });

  test('damage to one teammate does not count toward the other', () => {
    const env = testEnv();
    let g = dealCommanderDamage(teamGame(env), env, 0, 2, 11);
    g = dealCommanderDamage(g, env, 0, 3, 11);
    expect(lives(g)).toEqual([30, 30, 8, 8]);
    expect(g.players.some((p) => p.deathConfirmationPending || isEliminated(p))).toBe(false);
  });
});

describe('winning, places and history', () => {
  test('the last team standing wins together and the game is over', () => {
    const env = testEnv();
    const g = adjustLife(teamGame(env), 2, -30, env);
    expect(g.victory).toMatchObject({ seatIndex: 0, playerName: 'Player 1 & Player 2' });
    expect(isMatchUnfinished(g)).toBe(false);
    expect(isResumable(g)).toBe(false);
    expect([0, 1, 2, 3].map((i) => finishPlace(g, i, 0))).toEqual([1, 1, 2, 2]);
  });

  test('records once with both teammates as winners and does not retract', () => {
    const env = testEnv();
    const g = adjustLife(teamGame(env), 2, -30, env);
    const { recorded, retracted } = syncMatchRecord(emptyMatchBook(), g, env);
    expect(retracted).toBeUndefined();
    expect(recorded?.winnerSeatIndex).toBe(0);
    expect(recorded?.seats.map((s) => s.finishPlace)).toEqual([1, 1, 2, 2]);
  });

  test('six seats: places go by team', () => {
    const env = testEnv();
    let g = adjustLife(teamGame(env, 6), 4, -30, env);
    expect(g.victory).toBeUndefined();
    g = adjustLife(g, 1, -30, env);
    const { recorded } = recordLastStandingIfNeeded(emptyMatchBook(), g, env);
    expect(recorded?.winnerSeatIndex).toBe(2);
    expect(recorded?.seats.map((s) => s.finishPlace)).toEqual([2, 2, 1, 1, 3, 3]);
  });

  test('"Who won?" with a team picked gives both teammates first place', () => {
    const env = testEnv();
    const g = adjustLife(teamGame(env), 0, -5, env);
    const { recorded } = recordEarlyEnd(emptyMatchBook(), g, { kind: 'winner', seatIndex: 3 }, env);
    expect(recorded?.seats.map((s) => s.finishPlace)).toEqual([2, 2, 1, 1]);
  });

  test('career stats give both winners a win', () => {
    const env = testEnv();
    let g = teamGame(env);
    g = {
      ...g,
      players: g.players.map((p, i) => ({ ...p, linkedProfileId: `profile-${i}` })),
    };
    g = adjustLife(g, 0, -30, env);
    const book = emptyMatchBook();
    for (let i = 0; i < 4; i++) {
      book.careers[`profile-${i}`] = {
        matchesPlayed: 0,
        wins: 0,
        losses: 0,
        sumFinishPlace: 0,
        matchesWithPlacement: 0,
      };
    }
    const { book: after } = recordLastStandingIfNeeded(book, g, env);
    expect([0, 1, 2, 3].map((i) => after.careers[`profile-${i}`].wins)).toEqual([0, 0, 1, 1]);
    expect([0, 1, 2, 3].map((i) => after.careers[`profile-${i}`].losses)).toEqual([1, 1, 0, 0]);
  });
});

describe('table edits', () => {
  test('team life stays with the seats when two players swap', () => {
    const env = testEnv();
    const g = swapPlayers(adjustLife(teamGame(env), 0, -6, env), 1, 2);
    expect(lives(g)).toEqual([24, 24, 30, 30]);
  });

  test('the life log writes one line per team', () => {
    const env = testEnv();
    const before = teamGame(env);
    const after = adjustLife(before, 1, -3, env);
    const log = noteLifeChanges([], before, after, env);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ name: 'Player 1 & Player 2', from: 30, to: 27 });
  });
});

describe('team layout', () => {
  const rowsOf = (n: number, on: boolean) =>
    tableLayoutFor('onePlusMany', n, on).rows.map((r) => ({
      seats: r.cells.map((c) => c.playerIndex),
      top: r.isTopRow,
    }));

  test('one row per team, first team on the far side', () => {
    expect(rowsOf(4, true)).toEqual([
      { seats: [0, 1], top: true },
      { seats: [2, 3], top: false },
    ]);
    expect(rowsOf(6, true)).toEqual([
      { seats: [0, 1], top: true },
      { seats: [2, 3], top: false },
      { seats: [4, 5], top: false },
    ]);
  });

  test('off: the chosen style as before', () => {
    expect(tableLayoutFor('onePlusMany', 6, false)).toEqual(tableLayout('onePlusMany', 6));
  });
});
