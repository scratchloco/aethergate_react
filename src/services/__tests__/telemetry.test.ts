/** Analytics: parameters, user properties, and the table changes the Swift GameState logged. */
import {
  adjustCommanderDamageDraft,
  adjustToxicDraft,
  closeSeatOptions,
  confirmCommanderDamage,
  confirmToxic,
  openCommanderDamageMode,
  openCommanderDamageOutMode,
  openSeatOptions,
  openToxicMode,
  resetToStartingLife,
  settleTransientModes,
  type GameState,
} from '../../rules';
import { builtInQuips } from '../../rules/quips';
import { makeGame, testEnv } from '../../rules/__testUtils__/helpers';
import { DEFAULT_SETTINGS } from '../../state/settings';
import { trackGameChange } from '../gameTelemetry';
import {
  hasCustomOrModifiedDefeatQuips,
  matchContext,
  profileCountBucket,
  setAnalyticsSink,
  setTelemetryEnv,
  syncUserProperties,
  type Params,
} from '../telemetry';

type Logged = { name: string; params: Params };
let events: Logged[];
let props: Record<string, string>;

beforeEach(() => {
  events = [];
  props = {};
  setAnalyticsSink({
    logEvent: (name, params) => events.push({ name, params }),
    setUserProperty: (name, value) => {
      props[name] = value;
    },
  });
  setTelemetryEnv(() => ({ settings: { ...DEFAULT_SETTINGS }, now: 1_000_000 + 90_000 }));
});

afterAll(() => setAnalyticsSink());

const names = () => events.map((e) => e.name);

function step(prev: GameState, next: GameState, hint = {}): GameState {
  trackGameChange(prev, next, hint);
  return next;
}

describe('matchContext', () => {
  it('has the Swift keys with numbers for yes/no and no names', () => {
    const env = testEnv();
    const game = makeGame(env, 4, 40);
    const p = matchContext(game);
    expect(p).toMatchObject({
      match_session_id: game.sessionId,
      player_count: 4,
      linked_profile_count: 0,
      auto_death_enabled: 1,
      distraction_free_enabled: 0,
      has_active_pod: 0,
      table_layout_style: 'classic',
      starting_life: 40,
      eliminated_count: 0,
      remaining_count: 4,
      had_pending_death: 0,
    });
    expect(p.match_elapsed_seconds).toBeGreaterThanOrEqual(0);
    const values = Object.values(p);
    expect(values.every((v) => typeof v === 'string' || typeof v === 'number')).toBe(true);
    for (const player of game.players) expect(values).not.toContain(player.name);
  });
});

describe('user properties', () => {
  it('buckets the player count like Swift', () => {
    expect([0, 1, 2, 5, 6, 40].map(profileCountBucket)).toEqual([
      '0',
      '1',
      '2_5',
      '2_5',
      '6_plus',
      '6_plus',
    ]);
  });

  it('notices custom or edited defeat quips', () => {
    const shipped = builtInQuips('defeat');
    expect(hasCustomOrModifiedDefeatQuips(shipped)).toBe(false);
    expect(
      hasCustomOrModifiedDefeatQuips([
        ...shipped,
        { id: 'x', text: 'Mine', isNSFW: false, isEnabled: true },
      ]),
    ).toBe(true);
    expect(
      hasCustomOrModifiedDefeatQuips([{ ...shipped[0], text: 'Edited' }, ...shipped.slice(1)]),
    ).toBe(true);
    expect(hasCustomOrModifiedDefeatQuips(shipped.slice(1))).toBe(true);
  });

  it('sends settings as strings', () => {
    syncUserProperties({
      settings: { ...DEFAULT_SETTINGS },
      defeatQuips: builtInQuips('defeat'),
      profileCount: 3,
      podCount: 0,
    });
    expect(props).toEqual({
      distraction_free: '0',
      auto_death: '1',
      pace_nudge_enabled: '1',
      shake_dice_enabled: '1',
      hub_wheel_enabled: '1',
      long_press_step: '5',
      pace_nudge_minutes: '15',
      custom_defeat_quips: '0',
      profile_count_bucket: '2_5',
      has_saved_pod: '0',
    });
  });
});

describe('trackGameChange', () => {
  it('logs commander damage opened and confirmed with draft metrics', () => {
    const env = testEnv();
    let g = makeGame(env);
    g = step(g, openCommanderDamageMode(g, 1));
    g = step(g, adjustCommanderDamageDraft(g, 0, 0, 3));
    g = step(g, adjustCommanderDamageDraft(g, 2, 0, 2));
    step(g, confirmCommanderDamage(g, env));
    expect(names()).toEqual(['commander_mode_opened', 'commander_mode_confirmed']);
    expect(events[0].params).toMatchObject({
      focus_seat_index: 1,
      target_seat_index: 1,
      commander_damage_direction: 'in',
      target_was_eliminated_before_open: 0,
    });
    expect(events[1].params).toMatchObject({
      draft_delta_total: 5,
      slots_edited_count: 2,
      elimination_happened: 0,
      death_confirmation_pending_set: 0,
    });
  });

  it('logs outgoing mode with direction out', () => {
    const env = testEnv();
    let g = makeGame(env);
    g = step(g, openCommanderDamageOutMode(g, 2));
    g = step(g, adjustCommanderDamageDraft(g, 0, 0, 21));
    step(g, confirmCommanderDamage(g, env));
    expect(events[0].params.commander_damage_direction).toBe('out');
    // 21 commander damage asks "Did you Die?" first.
    expect(events[1].params).toMatchObject({
      focus_seat_index: 2,
      draft_delta_total: 21,
      death_confirmation_pending_set: 1,
    });
  });

  it('logs poison opened and confirmed; 10 sets a pending death', () => {
    const env = testEnv();
    let g = makeGame(env);
    g = step(g, openToxicMode(g, 3));
    g = step(g, adjustToxicDraft(g, 3, 10));
    step(g, confirmToxic(g, env));
    expect(names()).toEqual(['toxic_mode_opened', 'toxic_mode_confirmed']);
    expect(events[1].params).toMatchObject({
      seat_index: 3,
      draft_delta_total: 10,
      slots_edited_count: 1,
      death_confirmation_pending_set: 1,
    });
  });

  it('logs a commander draft thrown away by opening poison as cancelled (mode_switch)', () => {
    const env = testEnv();
    let g = makeGame(env);
    g = step(g, openCommanderDamageMode(g, 0));
    g = step(g, adjustCommanderDamageDraft(g, 1, 0, 4));
    step(g, openToxicMode(g, 2));
    expect(names()).toEqual([
      'commander_mode_opened',
      'commander_mode_cancelled',
      'toxic_mode_opened',
    ]);
    expect(events[1].params).toMatchObject({ cancel_reason: 'mode_switch', draft_delta_total: 4 });
  });

  it('logs seat options with the close reason', () => {
    const env = testEnv();
    let g = makeGame(env);
    g = step(g, openSeatOptions(g, 1));
    g = step(g, closeSeatOptions(g), { seatOptionsCloseReason: 'swipe_close' });
    g = step(g, openSeatOptions(g, 0));
    step(g, settleTransientModes(g, env));
    expect(events.map((e) => [e.name, e.params.seat_index, e.params.close_reason])).toEqual([
      ['seat_options_opened', 1, undefined],
      ['seat_options_closed', 1, 'swipe_close'],
      ['seat_options_opened', 0, undefined],
      ['seat_options_closed', 0, 'other'],
    ]);
  });

  it('logs each seat on its own when several seats are open at once', () => {
    const env = testEnv();
    let g = makeGame(env);
    g = step(g, openSeatOptions(g, 0));
    g = step(g, openSeatOptions(g, 2));
    g = step(g, openToxicMode(g, 0));
    g = step(g, openToxicMode(g, 2));
    g = step(g, adjustToxicDraft(g, 2, 3));
    g = step(g, confirmToxic(g, env, 2));
    step(g, confirmToxic(g, env, 0));
    expect(events.map((e) => [e.name, e.params.seat_index])).toEqual([
      ['seat_options_opened', 0],
      ['seat_options_opened', 2],
      ['seat_options_closed', 0],
      ['toxic_mode_opened', 0],
      ['seat_options_closed', 2],
      ['toxic_mode_opened', 2],
      ['toxic_mode_confirmed', 2],
      ['toxic_mode_confirmed', 0],
    ]);
    expect(events[6].params).toMatchObject({ draft_delta_total: 3 });
  });

  it('stays quiet when a reset starts a new session', () => {
    const env = testEnv();
    let g = makeGame(env);
    g = step(g, openToxicMode(g, 0));
    events = [];
    step(g, resetToStartingLife(g, env));
    expect(events).toEqual([]);
  });
});
