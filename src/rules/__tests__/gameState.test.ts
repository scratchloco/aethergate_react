/**
 * TypeScript twins of the 16 Swift `GameStateTests` (AetherGateTests/GameStateTests.swift).
 * Same names, same checks.
 */
import { dealCommanderDamage, makeGame, setPoison, testEnv } from '../__testUtils__/helpers';
import {
  adjustCommanderDamageDraft,
  commanderDamageTotal,
  confirmCommanderDamage,
  openCommanderDamageOutMode,
} from '../commanderDamage';
import { formatGameClock } from '../clock';
import {
  earlyEndFinishPlace,
  finishPlace,
  hasMatchProgress,
  isEliminated,
  isMatchUnfinished,
  standingIndices,
} from '../elimination';
import {
  adjustLife,
  canRevive,
  confirmPendingDeath,
  resetToStartingLife,
  resignSeat,
  revive,
} from '../game';
import {
  amountPerTick,
  intervalAfterTick,
  SPEED_COUNT_FASTEST_INTERVAL,
  SPEED_COUNT_FIRST_INTERVAL,
} from '../holdRepeat';
import { needsLifeMark } from '../lifeMarks';

describe('GameStateTests (ported from Swift)', () => {
  // MARK: Toxic / poison

  test('poison confirm does not change life', () => {
    const env = testEnv();
    const game = setPoison(makeGame(env), env, 0, 3);
    expect(game.players[0].toxicPoison).toBe(3);
    expect(game.players[0].currentLife).toBe(40);
    expect(game.players[0].deathConfirmationPending).toBe(false);
    expect(isEliminated(game.players[0])).toBe(false);
  });

  test('ten poison sets death confirmation pending without life change', () => {
    const env = testEnv();
    let game = setPoison(makeGame(env), env, 1, 10);
    expect(game.players[1].toxicPoison).toBe(10);
    expect(game.players[1].currentLife).toBe(40);
    expect(game.players[1].deathConfirmationPending).toBe(true);

    game = confirmPendingDeath(game, game.players[1].id, env);
    expect(game.players[1].lostToToxicPoison).toBe(true);
    expect(isEliminated(game.players[1])).toBe(true);
  });

  // MARK: Commander damage lethal under 21

  test('commander damage lethal under 21 with auto-death eliminates and can revive', () => {
    const env = testEnv({ autoDeath: true });
    let game = adjustLife(makeGame(env), 0, -30, env);
    expect(game.players[0].currentLife).toBe(10);

    game = dealCommanderDamage(game, env, 1, 0, 10);
    const id = game.players[0].id;
    expect(game.players[0].currentLife).toBe(0);
    expect(game.players[0].deathConfirmationPending).toBe(false);
    expect(isEliminated(game.players[0])).toBe(true);
    expect(canRevive(game, id)).toBe(true);

    game = revive(game, id, env);
    expect(game.players[0].currentLife).toBe(10);
    expect(isEliminated(game.players[0])).toBe(false);
    expect(commanderDamageTotal(game, game.players[1].id, id)).toBe(0);
    expect(canRevive(game, id)).toBe(false);
  });

  test('commander damage lethal under 21 without auto-death asks for confirmation', () => {
    const env = testEnv({ autoDeath: false });
    let game = adjustLife(makeGame(env), 0, -30, env);
    game = dealCommanderDamage(game, env, 1, 0, 10);
    const id = game.players[0].id;
    expect(game.players[0].currentLife).toBe(0);
    expect(game.players[0].deathConfirmationPending).toBe(true);
    expect(isEliminated(game.players[0])).toBe(false);

    game = confirmPendingDeath(game, id, env);
    expect(game.players[0].deathConfirmationPending).toBe(false);
    expect(isEliminated(game.players[0])).toBe(true);
    // Under 21 is a life loss, not a commander-damage loss.
    expect(game.players[0].lostToCommanderDamage).toBe(false);
    expect(canRevive(game, id)).toBe(true);
  });

  test('outgoing commander damage lethal under 21 with auto-death eliminates', () => {
    const env = testEnv({ autoDeath: true });
    let game = adjustLife(makeGame(env), 2, -35, env);
    game = openCommanderDamageOutMode(game, 0);
    game = adjustCommanderDamageDraft(game, 2, 0, 5);
    game = confirmCommanderDamage(game, env);
    expect(game.players[2].currentLife).toBe(0);
    expect(isEliminated(game.players[2])).toBe(true);
    expect(canRevive(game, game.players[2].id)).toBe(true);
  });

  // MARK: 21 commander damage

  test.each([true, false])('21 commander damage sets pending (autoDeath=%s)', (autoDeath) => {
    const env = testEnv({ autoDeath });
    let game = dealCommanderDamage(makeGame(env), env, 2, 0, 21);
    expect(game.players[0].currentLife).toBe(19);
    expect(game.players[0].deathConfirmationPending).toBe(true);
    expect(isEliminated(game.players[0])).toBe(false);

    game = confirmPendingDeath(game, game.players[0].id, env);
    expect(game.players[0].lostToCommanderDamage).toBe(true);
    expect(isEliminated(game.players[0])).toBe(true);
  });

  // MARK: adjustLife across 0

  test('adjust life across zero with auto-death', () => {
    const env = testEnv({ autoDeath: true });
    const game = adjustLife(makeGame(env), 1, -40, env);
    expect(isEliminated(game.players[1])).toBe(true);
    expect(game.players[1].deathConfirmationPending).toBe(false);
    expect(canRevive(game, game.players[1].id)).toBe(true);
  });

  test('adjust life across zero without auto-death', () => {
    const env = testEnv({ autoDeath: false });
    let game = adjustLife(makeGame(env), 1, -40, env);
    expect(game.players[1].deathConfirmationPending).toBe(true);
    expect(isEliminated(game.players[1])).toBe(false);

    // Gaining life back above 0 cancels the pending death.
    game = adjustLife(game, 1, 5, env);
    expect(game.players[1].currentLife).toBe(5);
    expect(game.players[1].deathConfirmationPending).toBe(false);
    expect(isEliminated(game.players[1])).toBe(false);
  });

  // MARK: Reset

  test('reset to starting life clears damage, poison and elimination', () => {
    const env = testEnv({ autoDeath: true });
    let game = makeGame(env);
    const oldSession = game.sessionId;
    game = dealCommanderDamage(game, env, 1, 0, 21);
    game = confirmPendingDeath(game, game.players[0].id, env);
    game = setPoison(game, env, 2, 4);
    game = adjustLife(game, 3, -50, env);

    game = resetToStartingLife(game, env);

    expect(game.sessionId).not.toBe(oldSession);
    expect(game.commanderDamage).toEqual({});
    expect(game.victory).toBeUndefined();
    for (const p of game.players) {
      expect(p.currentLife).toBe(40);
      expect(p.toxicPoison).toBe(0);
      expect(p.lostToCommanderDamage).toBe(false);
      expect(p.lostToToxicPoison).toBe(false);
      expect(p.deathConfirmationPending).toBe(false);
      expect(isEliminated(p)).toBe(false);
      expect(canRevive(game, p.id)).toBe(false);
    }
  });

  // MARK: Finish place

  test('finish place ordering', () => {
    const env = testEnv();
    let game = makeGame(env, 4);
    game = resignSeat(game, 2, env); // first out -> 4th
    game = resignSeat(game, 0, env); // 3rd
    game = resignSeat(game, 3, env); // 2nd
    expect(game.victory?.seatIndex).toBe(1);

    expect(finishPlace(game, 1, 1)).toBe(1);
    expect(finishPlace(game, 3, 1)).toBe(2);
    expect(finishPlace(game, 0, 1)).toBe(3);
    expect(finishPlace(game, 2, 1)).toBe(4);
  });

  // MARK: Hold to change (speed count)

  test('speed count counts by one and speeds up', () => {
    const mode = { kind: 'speedCount' } as const;
    expect(amountPerTick(mode)).toBe(1);
    const waits = Array.from({ length: 40 }, (_, i) => intervalAfterTick(mode, i));
    expect(waits[0]).toBeCloseTo(SPEED_COUNT_FIRST_INTERVAL, 4);
    for (let i = 1; i < waits.length; i++) {
      expect(waits[i]).toBeLessThanOrEqual(waits[i - 1]); // never slows down
    }
    expect(waits[5]).toBeLessThan(waits[0]); // gets faster while held
    expect(waits[waits.length - 1]).toBeCloseTo(SPEED_COUNT_FASTEST_INTERVAL, 4); // stops at a top speed
  });

  test('fixed step jumps every half second', () => {
    const mode = { kind: 'fixedStep', step: 10 } as const;
    expect(amountPerTick(mode)).toBe(10);
    expect(intervalAfterTick(mode, 0)).toBeCloseTo(0.5, 4);
    expect(intervalAfterTick(mode, 30)).toBeCloseTo(0.5, 4);
  });

  // MARK: Life digit marks (6 and 9)

  test('only life of exactly six or nine gets marked', () => {
    expect(needsLifeMark(6)).toBe(true);
    expect(needsLifeMark(9)).toBe(true);
    for (const life of [0, 1, 16, 19, 60, 66, 69, 96, -6, -9, 40]) {
      expect(needsLifeMark(life)).toBe(false);
    }
  });

  // MARK: Game clock

  test('game timer formatting', () => {
    expect(formatGameClock(0)).toBe('0:00');
    expect(formatGameClock(-5)).toBe('0:00');
    expect(formatGameClock(65)).toBe('1:05');
    expect(formatGameClock(59 * 60 + 59)).toBe('59:59');
    expect(formatGameClock(3725)).toBe('1:02:05');
  });

  // MARK: Early end finish places

  test('early end finish places', () => {
    const env = testEnv();
    let game = makeGame(env, 4);
    game = resignSeat(game, 3, env); // first out -> 4th
    game = resignSeat(game, 1, env); // second out -> 3rd
    expect(standingIndices(game)).toEqual([0, 2]);
    expect([0, 1, 2, 3].map((i) => earlyEndFinishPlace(game, i, 2))).toEqual([2, 3, 1, 4]);
    expect([0, 1, 2, 3].map((i) => earlyEndFinishPlace(game, i, undefined))).toEqual([1, 3, 1, 4]);
  });

  test('commander damage counts as progress', () => {
    const env = testEnv();
    let game = makeGame(env, 3);
    expect(hasMatchProgress(game)).toBe(false);
    game = dealCommanderDamage(game, env, 0, 1, 3);
    expect(hasMatchProgress(game)).toBe(true);
    expect(isMatchUnfinished(game)).toBe(true);
  });
});
