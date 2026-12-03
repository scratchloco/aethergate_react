/**
 * New tests for behavior the Swift suite does not cover (blueprint 02, "Plus new tests").
 */
import { dealCommanderDamage, makeGame, setPoison, testEnv } from '../__testUtils__/helpers';
import {
  countdownOptionLabel,
  clampCountdownSeconds,
  COUNTDOWN_OPTIONS_SECONDS,
  DEFAULT_COUNTDOWN_SECONDS,
  formatCountdownRemaining,
  nearestCountdownOption,
} from '../clock';
import {
  adjustCommanderDamageDraft,
  commanderDamageDraftSlot,
  commanderDamageSlot,
  commanderDamageTotal,
  confirmCommanderDamage,
  openCommanderDamageMode,
  openCommanderDamageOutMode,
} from '../commanderDamage';
import { isEliminated, isMatchUnfinished, standingIndices } from '../elimination';
import {
  adjustLife,
  applyCommanderToSeat,
  applyGameSetup,
  applySavedProfileToSeat,
  canRevive,
  clearSeatSwapFlash,
  confirmPendingDeath,
  createGame,
  deathQuip,
  flushPendingDeathsForAutoDeathOn,
  openSeatOptions,
  resignSeat,
  resizePlayerCount,
  revive,
  seatingFromProfiles,
  setPlayerName,
  setSeatCards,
  setSeatColors,
  settleTransientModes,
  swapPlayers,
} from '../game';
import { adjustToxicDraft, confirmToxic, openToxicMode } from '../poison';
import { isResumable, restoreGame, serializeGame } from '../savedGame';
import { DEFAULT_ORANGE, type SeatCard } from '../types';

const card = (name: string, keywords: string[] = []): SeatCard => ({
  cardId: name.toLowerCase().replace(/\s+/g, '-'),
  name,
  colorIdentity: [],
  keywords,
});

describe('new game', () => {
  test('guest seats with default life and colors', () => {
    const env = testEnv();
    const game = createGame(env, { playerCount: 3, startingLife: 30, podId: 'pod-1' });
    expect(game.players.map((p) => p.name)).toEqual(['Player 1', 'Player 2', 'Player 3']);
    expect(game.players.every((p) => p.currentLife === 30 && p.startingLife === 30)).toBe(true);
    expect(game.players[0].seatStroke).toEqual(DEFAULT_ORANGE);
    expect(game.activePodGroupId).toBe('pod-1');
    expect(new Set(game.players.map((p) => p.id)).size).toBe(3);
    expect(isMatchUnfinished(game)).toBe(false);
  });

  test('rejects player counts outside 2 to 6', () => {
    const env = testEnv();
    expect(() => createGame(env, { playerCount: 1 })).toThrow(RangeError);
    expect(() => createGame(env, { playerCount: 7 })).toThrow(RangeError);
  });

  test('seating from profiles copies names, links and colors in order', () => {
    const env = testEnv();
    const red = { r: 1, g: 0, b: 0 };
    const blue = { r: 0, g: 0, b: 1 };
    const game = seatingFromProfiles(
      [
        {
          id: 'a',
          displayName: 'Ana',
          seatStroke: red,
          seatText: blue,
          seatTextMatchesStroke: true,
        },
        {
          id: 'b',
          displayName: 'Bo',
          seatStroke: red,
          seatText: blue,
          seatTextMatchesStroke: false,
        },
      ],
      env,
      { startingLife: 20, podId: 'pod' },
    );
    expect(game.players.map((p) => [p.name, p.linkedProfileId])).toEqual([
      ['Ana', 'a'],
      ['Bo', 'b'],
    ]);
    expect(game.players[0].seatText).toEqual(red); // matches stroke
    expect(game.players[1].seatText).toEqual(blue);
    expect(game.players[1].currentLife).toBe(20);
  });
});

describe('actions never change the table they were given', () => {
  test('old state is left as it was', () => {
    const env = testEnv();
    const before = makeGame(env);
    const frozenCopy = JSON.parse(JSON.stringify(before));
    adjustLife(before, 0, -5, env);
    dealCommanderDamage(before, env, 1, 0, 7);
    resignSeat(before, 2, env);
    expect(JSON.parse(JSON.stringify(before))).toEqual(frozenCopy);
  });
});

describe('life', () => {
  test('life can go below zero', () => {
    const env = testEnv();
    const game = adjustLife(makeGame(env), 0, -45, env);
    expect(game.players[0].currentLife).toBe(-5);
  });

  test('first life change hides the reorder handles and marks activity', () => {
    const env = testEnv();
    const game = makeGame(env);
    expect(game.reorderHandlesHidden).toBe(false);
    const next = adjustLife(game, 0, -1, env);
    expect(next.reorderHandlesHidden).toBe(true);
    expect(next.lastTableActivityAt).toBeGreaterThan(game.lastTableActivityAt);
  });

  test('a seat lost to commander damage or poison ignores life taps', () => {
    const env = testEnv();
    let game = dealCommanderDamage(makeGame(env), env, 1, 0, 21);
    game = confirmPendingDeath(game, game.players[0].id, env);
    expect(adjustLife(game, 0, 5, env).players[0].currentLife).toBe(19);
  });

  test('auto-death picks a taunt at 0 and removes it when life comes back', () => {
    const env = testEnv({ autoDeath: true, randomDeathQuip: () => 'Bonk' });
    let game = adjustLife(makeGame(env), 0, -40, env);
    expect(deathQuip(game, game.players[0].id, 'fallback')).toBe('Bonk');
    game = adjustLife(game, 0, 3, env);
    expect(game.deathQuips[game.players[0].id]).toBeUndefined();
    expect(isEliminated(game.players[0])).toBe(false);
  });
});

describe('commander damage', () => {
  test('incoming draft starts from saved damage and never goes below zero', () => {
    const env = testEnv();
    let game = dealCommanderDamage(makeGame(env), env, 1, 0, 4);
    game = openCommanderDamageMode(game, 0);
    expect(commanderDamageDraftSlot(game, 1, 0)).toBe(4);
    game = adjustCommanderDamageDraft(game, 1, 0, -10);
    expect(commanderDamageDraftSlot(game, 1, 0)).toBe(0);
    game = confirmCommanderDamage(game, env);
    // Lowering commander damage gives the life back.
    expect(game.players[0].currentLife).toBe(40);
    expect(commanderDamageTotal(game, game.players[1].id, game.players[0].id)).toBe(0);
  });

  test('the focus seat cannot edit itself', () => {
    const env = testEnv();
    let game = openCommanderDamageMode(makeGame(env), 0);
    game = adjustCommanderDamageDraft(game, 0, 0, 5);
    game = confirmCommanderDamage(game, env);
    expect(game.players[0].currentLife).toBe(40);
  });

  test('outgoing mode hits several seats at once', () => {
    const env = testEnv();
    let game = openCommanderDamageOutMode(makeGame(env), 0);
    game = adjustCommanderDamageDraft(game, 1, 0, 3);
    game = adjustCommanderDamageDraft(game, 2, 0, 5);
    game = confirmCommanderDamage(game, env);
    const src = game.players[0].id;
    expect(game.players.map((p) => p.currentLife)).toEqual([40, 37, 35, 40]);
    expect(commanderDamageTotal(game, src, game.players[1].id)).toBe(3);
    expect(commanderDamageTotal(game, src, game.players[2].id)).toBe(5);
    expect(game.commanderDamageMode).toBeUndefined();
  });

  test('outgoing 21 sets pending on the target', () => {
    const env = testEnv();
    let game = openCommanderDamageOutMode(makeGame(env), 3);
    game = adjustCommanderDamageDraft(game, 1, 0, 21);
    game = confirmCommanderDamage(game, env);
    expect(game.players[1].deathConfirmationPending).toBe(true);
    expect(game.players[1].currentLife).toBe(19);
  });

  test('a partner pair is tracked as two commanders; 21 needs one of them to reach it', () => {
    const env = testEnv();
    let game = setSeatCards(makeGame(env), 1, {
      commander: card('Thrasios', ['Partner']),
      partner: card('Tymna', ['Partner']),
    });
    game = openCommanderDamageMode(game, 0);
    game = adjustCommanderDamageDraft(game, 1, 0, 12);
    game = adjustCommanderDamageDraft(game, 1, 1, 12);
    game = confirmCommanderDamage(game, env);
    const [t, s] = [game.players[0].id, game.players[1].id];
    expect(commanderDamageSlot(game, s, t, 0)).toBe(12);
    expect(commanderDamageSlot(game, s, t, 1)).toBe(12);
    expect(game.players[0].currentLife).toBe(16);
    expect(game.players[0].deathConfirmationPending).toBe(false); // 24 total, but no single 21

    game = dealCommanderDamage(game, env, 1, 0, 9, 1);
    expect(commanderDamageSlot(game, s, t, 1)).toBe(21);
    expect(game.players[0].deathConfirmationPending).toBe(true);
  });

  test('slot 1 is ignored for a seat without a partner', () => {
    const env = testEnv();
    let game = openCommanderDamageMode(makeGame(env), 0);
    game = adjustCommanderDamageDraft(game, 1, 1, 6);
    // Without a partner every request goes to slot 0.
    expect(commanderDamageDraftSlot(game, 1, 0)).toBe(6);
    expect(commanderDamageDraftSlot(game, 1, 1)).toBe(0);
  });

  test('old partner damage folds into one track when the partner is removed', () => {
    const env = testEnv();
    let game = setSeatCards(makeGame(env), 1, {
      commander: card('Thrasios', ['Partner']),
      partner: card('Tymna', ['Partner']),
    });
    game = dealCommanderDamage(game, env, 1, 0, 5, 0);
    game = dealCommanderDamage(game, env, 1, 0, 7, 1);
    game = applyCommanderToSeat(game, 1, card('Atraxa')); // clears the partner
    expect(game.players[1].partner).toBeUndefined();

    game = openCommanderDamageMode(game, 0);
    expect(commanderDamageDraftSlot(game, 1, 0)).toBe(12);
    game = confirmCommanderDamage(game, env);
    expect(game.players[0].currentLife).toBe(28); // folding alone does not change life
    expect(commanderDamageSlot(game, game.players[1].id, game.players[0].id, 1)).toBe(0);
  });

  test('settling applies an open commander draft instead of throwing it away', () => {
    const env = testEnv();
    let game = openCommanderDamageMode(makeGame(env), 2);
    game = adjustCommanderDamageDraft(game, 0, 0, 4);
    game = settleTransientModes(game, env);
    expect(game.players[2].currentLife).toBe(36);
    expect(game.commanderDamageMode).toBeUndefined();
  });

  test('opening poison mode discards an open commander draft (same as Swift)', () => {
    const env = testEnv();
    let game = openCommanderDamageMode(makeGame(env), 2);
    game = adjustCommanderDamageDraft(game, 0, 0, 4);
    game = openToxicMode(game, 1);
    expect(game.commanderDamageMode).toBeUndefined();
    expect(game.players[2].currentLife).toBe(40);
    expect(game.toxicDrafts).toEqual({ 1: 0 });
  });
});

describe('poison', () => {
  test('draft never goes below zero and settling saves it', () => {
    const env = testEnv();
    let game = openToxicMode(makeGame(env), 0);
    game = adjustToxicDraft(game, 0, -3);
    expect(game.toxicDrafts[0]).toBe(0);
    game = adjustToxicDraft(game, 0, 2);
    game = settleTransientModes(game, env);
    expect(game.players[0].toxicPoison).toBe(2);
    expect(game.toxicDrafts).toEqual({});
  });

  test('draft changes do nothing with no seat in poison mode', () => {
    const env = testEnv();
    const game = adjustToxicDraft(makeGame(env), 0, 3);
    expect(game.toxicDrafts).toEqual({});
    expect(confirmToxic(game, env).players[0].toxicPoison).toBe(0);
  });
});

describe('pending death check', () => {
  test('lowering poison below 10 cancels a pending death', () => {
    const env = testEnv();
    let game = setPoison(makeGame(env), env, 0, 10);
    expect(game.players[0].deathConfirmationPending).toBe(true);
    game = setPoison(game, env, 0, 9);
    expect(game.players[0].deathConfirmationPending).toBe(false);
    expect(game.pendingDeathSnapshots[game.players[0].id]).toBeUndefined();
  });

  test('lowering commander damage below 21 cancels a pending death', () => {
    const env = testEnv();
    let game = dealCommanderDamage(makeGame(env), env, 1, 0, 21);
    expect(game.players[0].deathConfirmationPending).toBe(true);
    game = dealCommanderDamage(game, env, 1, 0, -1);
    expect(game.players[0].deathConfirmationPending).toBe(false);
  });

  test('a pending seat still counts as standing, so no winner yet', () => {
    const env = testEnv({ autoDeath: false });
    let game = makeGame(env, 2);
    game = adjustLife(game, 0, -40, env);
    expect(standingIndices(game)).toEqual([0, 1]);
    expect(game.victory).toBeUndefined();
    game = confirmPendingDeath(game, game.players[0].id, env);
    expect(game.victory?.seatIndex).toBe(1);
  });

  test('Did you Die? without a pending death does nothing', () => {
    const env = testEnv();
    const game = makeGame(env);
    expect(confirmPendingDeath(game, game.players[0].id, env)).toEqual(game);
  });

  test('turning Auto-death on confirms life-only pending deaths, not poison or 21', () => {
    const off = testEnv({ autoDeath: false });
    let game = adjustLife(makeGame(off), 0, -40, off); // life only
    game = setPoison(game, off, 1, 10); // poison
    game = dealCommanderDamage(game, off, 3, 2, 21); // 21
    const on = { ...off, autoDeath: true };
    game = flushPendingDeathsForAutoDeathOn(game, on);
    expect(isEliminated(game.players[0])).toBe(true);
    expect(game.players[1].deathConfirmationPending).toBe(true);
    expect(game.players[2].deathConfirmationPending).toBe(true);
  });
});

describe('resign and revive', () => {
  test('resign knocks out, counts, and can be revived', () => {
    const env = testEnv();
    let game = adjustLife(makeGame(env), 1, -7, env);
    game = resignSeat(game, 1, env);
    const id = game.players[1].id;
    expect(game.players[1].currentLife).toBe(0);
    expect(isEliminated(game.players[1])).toBe(true);
    expect(game.matchResignCount).toBe(1);
    expect(game.deathQuips[id]).toBeDefined();

    game = revive(game, id, env);
    expect(game.players[1].currentLife).toBe(33);
    expect(game.matchReviveCount).toBe(1);
    expect(canRevive(game, id)).toBe(false);
  });

  test('resigning an already knocked-out seat does nothing', () => {
    const env = testEnv();
    const game = resignSeat(makeGame(env), 0, env);
    expect(resignSeat(game, 0, env)).toEqual(game);
  });

  test('revive restores the whole table, including other seats', () => {
    const env = testEnv();
    let game = dealCommanderDamage(makeGame(env), env, 2, 1, 6);
    game = adjustLife(game, 0, -40, env); // seat 0 out
    game = adjustLife(game, 3, -2, env); // happens after the knockout
    game = revive(game, game.players[0].id, env);
    expect(game.players.map((p) => p.currentLife)).toEqual([40, 34, 40, 40]);
    expect(commanderDamageTotal(game, game.players[2].id, game.players[1].id)).toBe(6);
  });

  test('revive takes a player out of the knockout order and clears victory', () => {
    const env = testEnv();
    let game = makeGame(env, 3);
    game = resignSeat(game, 0, env);
    game = resignSeat(game, 1, env);
    expect(game.victory?.seatIndex).toBe(2);
    game = revive(game, game.players[1].id, env);
    expect(game.eliminationOrder).toEqual([game.players[0].id]);
    expect(game.victory).toBeUndefined();
  });

  test('knockouts in one update are ordered by seat', () => {
    const env = testEnv();
    let game = adjustLife(makeGame(env), 3, -38, env);
    game = adjustLife(game, 1, -38, env);
    game = openCommanderDamageOutMode(game, 0);
    game = adjustCommanderDamageDraft(game, 3, 0, 5);
    game = adjustCommanderDamageDraft(game, 1, 0, 5);
    game = confirmCommanderDamage(game, env);
    expect(game.eliminationOrder).toEqual([game.players[1].id, game.players[3].id]);
  });
});

describe('resets, resize and swap', () => {
  test('restart keeps seats, names and commanders but starts fresh', () => {
    const env = testEnv();
    let game = setPlayerName(makeGame(env), 0, '  Casper  ');
    game = applyCommanderToSeat(game, 0, card('Atraxa'));
    game = resignSeat(game, 1, env);
    const session = game.sessionId;
    game = applyGameSetup(game, 4, 30, env);
    expect(game.sessionId).not.toBe(session);
    expect(game.players[0].name).toBe('Casper');
    expect(game.players[0].commander?.name).toBe('Atraxa');
    expect(game.players.every((p) => p.currentLife === 30 && p.startingLife === 30)).toBe(true);
    expect(game.eliminationOrder).toEqual([]);
    expect(canRevive(game, game.players[1].id)).toBe(false);
  });

  test('shrinking drops seats from the end and their damage', () => {
    const env = testEnv();
    let game = dealCommanderDamage(makeGame(env), env, 3, 0, 5);
    game = dealCommanderDamage(game, env, 1, 0, 2);
    const removed = game.players[3].id;
    game = resizePlayerCount(game, 3, env);
    expect(game.players).toHaveLength(3);
    expect(game.commanderDamage[removed]).toBeUndefined();
    expect(commanderDamageTotal(game, game.players[1].id, game.players[0].id)).toBe(2);
  });

  test('growing appends guests with the first seat starting life', () => {
    const env = testEnv();
    const game = resizePlayerCount(makeGame(env, 2, 25), 4, env);
    expect(game.players.map((p) => [p.name, p.startingLife])).toEqual([
      ['Player 1', 25],
      ['Player 2', 25],
      ['Player 3', 25],
      ['Player 4', 25],
    ]);
  });

  test('shrinking closes a mode that points at a removed seat', () => {
    const env = testEnv();
    let game = openCommanderDamageMode(makeGame(env, 5), 4);
    game = resizePlayerCount(game, 3, env);
    expect(game.commanderDamageMode).toBeUndefined();
    game = openToxicMode(game, 2);
    game = resizePlayerCount(game, 2, env);
    expect(game.toxicDrafts).toEqual({});
  });

  test('swapping seats keeps all damage tied to the players', () => {
    const env = testEnv();
    let game = dealCommanderDamage(makeGame(env), env, 1, 0, 8);
    const [a, b] = [game.players[0].id, game.players[1].id];
    game = openSeatOptions(game, 2);
    game = swapPlayers(game, 0, 1);
    expect(game.players[0].id).toBe(b);
    expect(game.players[1].id).toBe(a);
    expect(commanderDamageTotal(game, b, a)).toBe(8);
    expect(game.players[1].currentLife).toBe(32);
    expect(game.expandedSeatOptionsIndices).toEqual([]);
    expect(game.seatSwapFlashIndices).toEqual([0, 1]);
  });

  test('swap flash clears only for the latest swap', () => {
    const env = testEnv();
    const first = swapPlayers(makeGame(env), 0, 1);
    const second = swapPlayers(first, 2, 3);
    expect(clearSeatSwapFlash(second, first.seatSwapFlashGeneration).seatSwapFlashIndices).toEqual([
      2, 3,
    ]);
    expect(clearSeatSwapFlash(second, second.seatSwapFlashGeneration).seatSwapFlashIndices).toEqual(
      [],
    );
  });
});

describe('seat edits', () => {
  test('empty names are ignored', () => {
    const env = testEnv();
    expect(setPlayerName(makeGame(env), 0, '   ').players[0].name).toBe('Player 1');
  });

  test('picking a commander clears partner and background', () => {
    const env = testEnv();
    let game = setSeatCards(makeGame(env), 0, {
      commander: card('Wilson', ['Choose a background']),
      background: card('Raised by Giants'),
    });
    game = applyCommanderToSeat(game, 0, card('Atraxa'));
    expect(game.players[0].background).toBeUndefined();
    expect(game.players[0].partner).toBeUndefined();
  });

  test('text color follows the outline when they match', () => {
    const env = testEnv();
    const red = { r: 1, g: 0, b: 0 };
    const blue = { r: 0, g: 0, b: 1 };
    expect(setSeatColors(makeGame(env), 0, red, blue, true).players[0].seatText).toEqual(red);
    expect(setSeatColors(makeGame(env), 0, red, blue, false).players[0].seatText).toEqual(blue);
  });

  test('saved profile sets name, link and colors', () => {
    const env = testEnv();
    const red = { r: 1, g: 0, b: 0 };
    const game = applySavedProfileToSeat(makeGame(env), 2, {
      id: 'p1',
      displayName: 'Mo',
      seatStroke: red,
      seatText: red,
      seatTextMatchesStroke: true,
    });
    expect(game.players[2]).toMatchObject({ name: 'Mo', linkedProfileId: 'p1', seatStroke: red });
  });
});

describe('saved game in progress (decision 3)', () => {
  test('round trip keeps everything, and Revive still works after restoring', () => {
    const env = testEnv();
    let game = dealCommanderDamage(makeGame(env), env, 1, 0, 9);
    game = setPoison(game, env, 2, 4);
    game = adjustLife(game, 3, -40, env);
    const restored = restoreGame(serializeGame(game));
    expect(restored).toEqual(JSON.parse(JSON.stringify(game)));
    expect(isResumable(restored!)).toBe(true);

    const revived = revive(restored!, restored!.players[3].id, env);
    expect(revived.players[3].currentLife).toBe(40);
  });

  test('open editors are not saved', () => {
    const env = testEnv();
    let game = openCommanderDamageMode(makeGame(env), 0);
    game = adjustCommanderDamageDraft(game, 1, 0, 5);
    const restored = restoreGame(serializeGame(game))!;
    expect(restored.commanderDamageMode).toBeUndefined();
    expect(restored.draftBySourceIndex).toEqual({});
  });

  test('a game saved before seats could open at once still loads with nothing open', () => {
    const env = testEnv();
    const { expandedSeatOptionsIndices: _o, toxicDrafts: _t, ...rest } = makeGame(env);
    const old = { ...rest, expandedSeatOptionsIndex: 2, toxicModeSeatIndex: 1, toxicDraft: 3 };
    const restored = restoreGame(JSON.stringify({ version: 1, game: old }))!;
    expect(restored.expandedSeatOptionsIndices).toEqual([]);
    expect(restored.toxicDrafts).toEqual({});
    expect(openToxicMode(openSeatOptions(restored, 0), 1).toxicDrafts).toEqual({ 1: 0 });
  });

  test('damaged or unknown data is refused', () => {
    expect(restoreGame(undefined)).toBeUndefined();
    expect(restoreGame('')).toBeUndefined();
    expect(restoreGame('{not json')).toBeUndefined();
    expect(restoreGame(JSON.stringify({ version: 99, game: {} }))).toBeUndefined();
    expect(restoreGame(JSON.stringify({ version: 1, game: { players: [] } }))).toBeUndefined();
  });

  test('a finished game is not offered as Resume Game', () => {
    const env = testEnv();
    const game = resignSeat(makeGame(env, 2), 0, env);
    expect(isResumable(game)).toBe(false);
  });
});

describe('countdown timer (decision 5a)', () => {
  test('the 90 second default has its own option and label', () => {
    expect(COUNTDOWN_OPTIONS_SECONDS).toContain(90);
    expect(nearestCountdownOption(DEFAULT_COUNTDOWN_SECONDS)).toBe(90);
    expect(countdownOptionLabel(90)).toBe('1m 30s');
  });

  test('labels and remaining time text', () => {
    expect(COUNTDOWN_OPTIONS_SECONDS.map(countdownOptionLabel)).toEqual([
      '1m',
      '1m 30s',
      '3m',
      '5m',
      '10m',
      '15m',
    ]);
    expect(countdownOptionLabel(45)).toBe('45s');
    expect(formatCountdownRemaining(90)).toBe('1:30');
    expect(formatCountdownRemaining(59)).toBe('59');
    expect(formatCountdownRemaining(-1)).toBe('0');
  });

  test('saved lengths are kept between 10 seconds and 15 minutes', () => {
    expect(clampCountdownSeconds(3)).toBe(10);
    expect(clampCountdownSeconds(120)).toBe(120);
    expect(clampCountdownSeconds(900)).toBe(900);
    expect(clampCountdownSeconds(1200)).toBe(900);
    // Picking 15m really gives 15m.
    expect(nearestCountdownOption(clampCountdownSeconds(900))).toBe(900);
  });
});
