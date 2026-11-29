/**
 * Step 11: partner split on the fly. Every seat starts with one commander damage tracker; Add
 * Partner in seat options (swipe up) splits a seat into two mid-game.
 */
import { dealCommanderDamage, makeGame, testEnv } from '../__testUtils__/helpers';
import {
  adjustCommanderDamageDraft,
  canMergeCommanderDamage,
  commanderDamageDraftSlot,
  commanderDamageSlot,
  confirmCommanderDamage,
  hasPartnerCommander,
  mergeCommanderDamage,
  openCommanderDamageMode,
  openCommanderDamageOutMode,
  splitCommanderDamage,
} from '../commanderDamage';
import {
  applyGameSetup,
  createGame,
  resetToStartingLife,
  setSeatCards,
  swapPlayers,
} from '../game';
import { restoreGame, serializeGame } from '../savedGame';

describe('partner split', () => {
  test('every seat starts with one tracker', () => {
    const env = testEnv();
    const game = createGame(env, { playerCount: 4 });
    expect(game.players.every((p) => !hasPartnerCommander(p))).toBe(true);
  });

  test('damage so far stays on the first commander; the second starts at 0', () => {
    const env = testEnv();
    let game = dealCommanderDamage(makeGame(env), env, 1, 0, 8, 0);
    game = splitCommanderDamage(game, 1);
    expect(hasPartnerCommander(game.players[1])).toBe(true);
    const [t, s] = [game.players[0].id, game.players[1].id];
    expect(commanderDamageSlot(game, s, t, 0)).toBe(8);
    expect(commanderDamageSlot(game, s, t, 1)).toBe(0);

    game = dealCommanderDamage(game, env, 1, 0, 5, 1);
    expect(commanderDamageSlot(game, s, t, 0)).toBe(8);
    expect(commanderDamageSlot(game, s, t, 1)).toBe(5);
    expect(game.players[0].currentLife).toBe(40 - 13);
  });

  test('splitting with the received editor open keeps the unsaved draft on the first commander', () => {
    const env = testEnv();
    let game = openCommanderDamageMode(makeGame(env), 0);
    game = adjustCommanderDamageDraft(game, 1, 0, 6);
    game = splitCommanderDamage(game, 1);
    expect(commanderDamageDraftSlot(game, 1, 0)).toBe(6);
    expect(commanderDamageDraftSlot(game, 1, 1)).toBe(0);
    game = adjustCommanderDamageDraft(game, 1, 1, 4);
    game = confirmCommanderDamage(game, env);
    const [t, s] = [game.players[0].id, game.players[1].id];
    expect(commanderDamageSlot(game, s, t, 0)).toBe(6);
    expect(commanderDamageSlot(game, s, t, 1)).toBe(4);
    expect(game.players[0].currentLife).toBe(30);
  });

  test('splitting with the dealt editor open adds a second band toward every opponent', () => {
    const env = testEnv();
    let game = openCommanderDamageOutMode(makeGame(env), 2);
    game = adjustCommanderDamageDraft(game, 0, 0, 3);
    game = splitCommanderDamage(game, 2);
    for (const i of [0, 1, 3]) expect(commanderDamageDraftSlot(game, i, 1)).toBe(0);
    expect(commanderDamageDraftSlot(game, 0, 0)).toBe(3);
    game = adjustCommanderDamageDraft(game, 3, 1, 7);
    game = confirmCommanderDamage(game, env);
    const s = game.players[2].id;
    expect(commanderDamageSlot(game, s, game.players[0].id, 0)).toBe(3);
    expect(commanderDamageSlot(game, s, game.players[3].id, 1)).toBe(7);
  });

  test('21 still needs a single commander to reach it after a split', () => {
    const env = testEnv();
    let game = dealCommanderDamage(makeGame(env), env, 1, 0, 15, 0);
    game = splitCommanderDamage(game, 1);
    game = dealCommanderDamage(game, env, 1, 0, 15, 1);
    expect(game.players[0].deathConfirmationPending).toBe(false);
    game = dealCommanderDamage(game, env, 1, 0, 6, 1);
    expect(game.players[0].deathConfirmationPending).toBe(true);
  });

  test('splitting twice or out of range does nothing', () => {
    const env = testEnv();
    const once = splitCommanderDamage(makeGame(env), 1);
    expect(splitCommanderDamage(once, 1)).toBe(once);
    const base = makeGame(env);
    expect(splitCommanderDamage(base, 9)).toBe(base);
  });

  test('the split follows the player when seats swap and survives a save and restore', () => {
    const env = testEnv();
    let game = splitCommanderDamage(makeGame(env), 1);
    const id = game.players[1].id;
    game = swapPlayers(game, 1, 3);
    expect(game.players[3].id).toBe(id);
    expect(hasPartnerCommander(game.players[3])).toBe(true);
    const restored = restoreGame(serializeGame(game));
    expect(restored && hasPartnerCommander(restored.players[3])).toBe(true);
  });

  test('rematch and restart go back to one tracker per seat', () => {
    const env = testEnv();
    const split = splitCommanderDamage(makeGame(env), 1);
    expect(hasPartnerCommander(resetToStartingLife(split, env).players[1])).toBe(false);
    expect(hasPartnerCommander(applyGameSetup(split, 4, 40, env).players[1])).toBe(false);
  });
});

describe('Remove Partner (undoing a split)', () => {
  test('a mistaken add goes back to one tracker with nothing lost', () => {
    const env = testEnv();
    let game = dealCommanderDamage(makeGame(env), env, 1, 0, 8, 0);
    game = splitCommanderDamage(game, 1);
    expect(canMergeCommanderDamage(game.players[1])).toBe(true);
    game = mergeCommanderDamage(game, 1);
    expect(hasPartnerCommander(game.players[1])).toBe(false);
    expect(commanderDamageSlot(game, game.players[1].id, game.players[0].id, 0)).toBe(8);
    expect(game.players[0].currentLife).toBe(32);
  });

  test('partner damage, saved and in the open draft, folds into the first commander', () => {
    const env = testEnv();
    let game = splitCommanderDamage(makeGame(env), 1);
    game = dealCommanderDamage(game, env, 1, 0, 5, 0);
    game = dealCommanderDamage(game, env, 1, 0, 4, 1);
    game = openCommanderDamageMode(game, 0);
    game = adjustCommanderDamageDraft(game, 1, 1, 2);
    game = mergeCommanderDamage(game, 1);
    expect(commanderDamageDraftSlot(game, 1, 0)).toBe(11);
    expect(commanderDamageDraftSlot(game, 1, 1)).toBe(0);
    game = confirmCommanderDamage(game, env);
    const [t, s] = [game.players[0].id, game.players[1].id];
    expect(commanderDamageSlot(game, s, t, 0)).toBe(11);
    expect(commanderDamageSlot(game, s, t, 1)).toBe(0);
    expect(game.players[0].currentLife).toBe(29);
  });

  test('merging in the dealt editor folds every opponent’s draft', () => {
    const env = testEnv();
    let game = openCommanderDamageOutMode(splitCommanderDamage(makeGame(env), 2), 2);
    game = adjustCommanderDamageDraft(game, 0, 1, 3);
    game = adjustCommanderDamageDraft(game, 3, 0, 1);
    game = adjustCommanderDamageDraft(game, 3, 1, 1);
    game = mergeCommanderDamage(game, 2);
    expect(commanderDamageDraftSlot(game, 0, 0)).toBe(3);
    expect(commanderDamageDraftSlot(game, 3, 0)).toBe(2);
  });

  test('a seat that was never split, or has a partner card, cannot be merged', () => {
    const env = testEnv();
    const base = makeGame(env);
    expect(mergeCommanderDamage(base, 1)).toBe(base);
    const withCard = setSeatCards(base, 1, {
      commander: { cardId: 'a', name: 'Thrasios', colorIdentity: [], keywords: ['Partner'] },
      partner: { cardId: 'b', name: 'Tymna', colorIdentity: [], keywords: ['Partner'] },
    });
    expect(canMergeCommanderDamage(withCard.players[1])).toBe(false);
    expect(mergeCommanderDamage(withCard, 1)).toBe(withCard);
  });
});
