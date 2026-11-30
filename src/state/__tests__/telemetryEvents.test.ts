/** The store logs starts and finished games like the Swift app. */
import { adjustLife } from '../../rules';
import { setAnalyticsSink, type Params } from '../../services/telemetry';
import { createMemoryKv } from '../../storage/kv';
import { testDb } from '../../storage/__testUtils__/testDb';
import { applyGame, clearSavedGame, gameStore, startFromSetup } from '../gameStore';
import { configureServices } from '../services';
import { settingsStore } from '../settingsStore';
import { wireTelemetry } from '../telemetryWiring';

let events: { name: string; params: Params }[];

beforeEach(() => {
  jest.useFakeTimers();
  let id = 0;
  configureServices({
    db: testDb().db,
    kv: createMemoryKv(),
    newId: () => `id-${++id}`,
    now: () => 1_000_000 + id * 1000,
  });
  settingsStore.getState().load();
  gameStore.setState({ game: undefined, lastRecorded: undefined });
  wireTelemetry();
  events = [];
  setAnalyticsSink({
    logEvent: (name, params) => events.push({ name, params }),
    setUserProperty: () => {},
  });
});

afterEach(() => {
  clearSavedGame();
  setAnalyticsSink();
  jest.useRealTimers();
});

it('logs the launch action, the start and the finished game', () => {
  startFromSetup({ playerCount: 2, startingLife: 20, seatProfileIds: [] });
  expect(events.map((e) => e.name)).toEqual(['session_launch_action', 'match_started']);
  expect(events[0].params).toMatchObject({
    action: 'new_game',
    player_count: 2,
    starting_life: 20,
  });
  expect(events[1].params).toMatchObject({
    source: 'launch_new_game',
    table_layout_style: 'classic',
  });

  events = [];
  applyGame((g, env) => adjustLife(g, 1, -20, env));
  const done = events.find((e) => e.name === 'match_completed');
  expect(done?.params).toMatchObject({
    winner_seat_index: 0,
    result_kind: 'lastStanding',
    elimination_count: 1,
    life_eliminations: 1,
  });
});

it('logs a start from the table as game setup', () => {
  startFromSetup({ playerCount: 4, startingLife: 40, seatProfileIds: [] }, 'table');
  expect(events.map((e) => [e.name, e.params.source])).toEqual([
    ['match_started', 'game_setup'],
    ['game_setup_applied', 'game_setup_view'],
  ]);
});
