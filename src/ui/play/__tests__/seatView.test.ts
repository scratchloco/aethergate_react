import {
  adjustCommanderDamageDraft,
  adjustLife,
  openCommanderDamageMode,
  openCommanderDamageOutMode,
  openToxicMode,
  setSeatCards,
  splitCommanderDamage,
  type SeatCard,
} from '../../../rules';
import { makeGame, testEnv } from '../../../rules/__testUtils__/helpers';
import { seatView } from '../seatView';

const card = (name: string): SeatCard => ({
  cardId: name,
  name,
  colorIdentity: [],
  keywords: [],
});

describe('seatView', () => {
  it('is a normal seat with no mode', () => {
    const env = testEnv();
    const v = seatView(makeGame(env), 0);
    expect(v.role).toBe('normal');
    expect(v.knockedOut).toBe(false);
  });

  it('marks the focus and editor seats for commander damage received', () => {
    const env = testEnv();
    let g = openCommanderDamageMode(makeGame(env), 1);
    g = adjustCommanderDamageDraft(g, 0, 0, 3);
    expect(seatView(g, 1).role).toBe('incomingFocus');
    const editor = seatView(g, 0);
    expect(editor.role).toBe('commanderEditor');
    expect(editor.slot0).toBe(3);
    expect(editor.caption).toBe('→ Player 2');
    expect(editor.partner).toBe(false);
  });

  it('shows two labeled bands when the source has a partner', () => {
    const env = testEnv();
    let g = setSeatCards(makeGame(env), 2, {
      commander: card('Thrasios'),
      partner: card('Tymna'),
    });
    g = openCommanderDamageOutMode(g, 2);
    g = adjustCommanderDamageDraft(g, 0, 1, 4);
    expect(seatView(g, 2).role).toBe('outgoingFocus');
    const v = seatView(g, 0);
    expect(v.partner).toBe(true);
    expect(v.slot0Label).toBe('Thrasios');
    expect(v.slot1Label).toBe('Tymna');
    expect(v.slot1).toBe(4);
    expect(v.caption).toBe('Player 3 dealing damage to Player 1');
  });

  it('points the + at the right seat and shows two bands once split', () => {
    const env = testEnv();
    const incoming = openCommanderDamageMode(makeGame(env), 1);
    expect(seatView(incoming, 0).sourceIndex).toBe(0);
    const outgoing = openCommanderDamageOutMode(makeGame(env), 2);
    expect(seatView(outgoing, 0).sourceIndex).toBe(2);
    const v = seatView(splitCommanderDamage(outgoing, 2), 0);
    expect(v.partner).toBe(true);
    expect(v.slot0Label).toBe('Commander');
    expect(v.slot1Label).toBe('Partner');
    expect(v.canMerge).toBe(true);
    expect(seatView(outgoing, 0).canMerge).toBe(false);
  });

  it('marks the toxic seat and the others', () => {
    const env = testEnv();
    const g = openToxicMode(makeGame(env), 3);
    expect(seatView(g, 3).role).toBe('toxicEditor');
    expect(seatView(g, 0).role).toBe('otherDuringToxic');
  });

  it('a knocked-out seat has its quip and can be revived', () => {
    const env = testEnv({ randomDeathQuip: () => 'Bonk' });
    const g = adjustLife(makeGame(env), 0, -40, env);
    const v = seatView(g, 0);
    expect(v.knockedOut).toBe(true);
    expect(v.quip).toBe('Bonk');
    expect(v.canRevive).toBe(true);
  });
});
