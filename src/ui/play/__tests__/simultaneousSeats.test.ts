/**
 * Several players use their own seat at the same time (for example everyone adding poison after
 * a Toxic hit). Opening one seat's options or poison editor leaves the other seats alone.
 */
import {
  adjustToxicDraft,
  closeSeatOptions,
  confirmToxic,
  openCommanderDamageMode,
  openSeatOptions,
  openToxicMode,
  settleTransientModes,
} from '../../../rules';
import { makeGame, testEnv } from '../../../rules/__testUtils__/helpers';
import { seatView } from '../seatView';

const open = (g: ReturnType<typeof makeGame>) =>
  g.players.map((_, i) => seatView(g, i).optionsOpen);

describe('several seats at once', () => {
  it('opening one seat options leaves another seat options open', () => {
    const env = testEnv();
    let g = openSeatOptions(makeGame(env), 0);
    g = openSeatOptions(g, 2);
    expect(open(g)).toEqual([true, false, true, false]);
  });

  it('closing one seat options leaves the others open', () => {
    const env = testEnv();
    let g = openSeatOptions(openSeatOptions(makeGame(env), 0), 2);
    g = closeSeatOptions(g, 0);
    expect(open(g)).toEqual([false, false, true, false]);
  });

  it('two seats edit poison at the same time and apply on their own', () => {
    const env = testEnv();
    let g = openSeatOptions(openSeatOptions(openSeatOptions(makeGame(env), 0), 1), 2);
    g = openToxicMode(g, 0);
    g = openToxicMode(g, 2);
    // The seats that picked Toxic close their grid; seat 1 keeps its grid open.
    expect(open(g)).toEqual([false, true, false, false]);
    expect(seatView(g, 0).role).toBe('toxicEditor');
    expect(seatView(g, 2).role).toBe('toxicEditor');
    expect(seatView(g, 1).role).toBe('otherDuringToxic');

    g = adjustToxicDraft(g, 0, 3);
    g = adjustToxicDraft(g, 2, 5);
    expect(seatView(g, 0).slot0).toBe(3);
    expect(seatView(g, 2).slot0).toBe(5);

    g = confirmToxic(g, env, 0);
    expect(g.players[0].toxicPoison).toBe(3);
    expect(g.players[2].toxicPoison).toBe(0);
    expect(seatView(g, 0).role).toBe('otherDuringToxic');
    expect(seatView(g, 2).role).toBe('toxicEditor');
    expect(seatView(g, 2).slot0).toBe(5);

    g = adjustToxicDraft(g, 2, 1);
    g = confirmToxic(g, env, 2);
    expect(g.players[2].toxicPoison).toBe(6);
    expect(seatView(g, 2).role).toBe('normal');
  });

  it('confirming with no seat named applies every open poison draft', () => {
    const env = testEnv();
    let g = openToxicMode(openToxicMode(makeGame(env), 1), 3);
    g = adjustToxicDraft(g, 1, 2);
    g = adjustToxicDraft(g, 3, 4);
    g = confirmToxic(g, env);
    expect(g.players.map((p) => p.toxicPoison)).toEqual([0, 2, 0, 4]);
    expect(g.players.map((_, i) => seatView(g, i).role)).toEqual([
      'normal',
      'normal',
      'normal',
      'normal',
    ]);
  });

  it('a sheet or overlay settles every seat', () => {
    const env = testEnv();
    let g = openToxicMode(makeGame(env), 1);
    g = adjustToxicDraft(g, 1, 2);
    g = openSeatOptions(openSeatOptions(g, 0), 3);
    g = settleTransientModes(g, env);
    expect(g.players[1].toxicPoison).toBe(2);
    expect(open(g)).toEqual([false, false, false, false]);
    expect(seatView(g, 1).role).toBe('normal');
  });

  it('commander damage takes the whole table: it closes every grid and applies poison drafts first', () => {
    const env = testEnv();
    let g = openToxicMode(makeGame(env), 1);
    g = adjustToxicDraft(g, 1, 2);
    g = openSeatOptions(g, 3);
    g = openCommanderDamageMode(confirmToxic(g, env), 0);
    expect(g.players[1].toxicPoison).toBe(2);
    expect(open(g)).toEqual([false, false, false, false]);
    expect(seatView(g, 1).role).toBe('commanderEditor');
  });
});
