/**
 * Runs the go-first roulette. Port of `StartingPlayerRouletteCoordinator.swift`.
 *
 * Each round a random seat still in the draw "goes last": the highlight runs around the table
 * at least two laps, slowing down, and lands on it. That seat dims and shows a go-last quip,
 * word by word. The last seat left wins: pulsing crown and name. Tapping during a round skips
 * to its result; tapping at the end closes it.
 */
import {
  ROULETTE_QUICK_HOLD_MS,
  ROULETTE_QUIP_HOLD_MS,
  ROULETTE_ROUND_GAP_MS,
  rouletteRing,
  spinPlan,
  type TableLayout,
} from '../../rules';
import * as Telemetry from '../../services/telemetry';
import {
  gameStore,
  IDLE_ROULETTE,
  randomGoLastQuip,
  tableUiStore,
  type RouletteState,
} from '../../state';
import { successFeedback, tapFeedback } from '../feedback';
import { quipRevealMs } from './DeathQuip';

let run = 0;
let skipRequested = false;
let wake: (() => void) | undefined;

function setRoulette(patch: Partial<RouletteState>): void {
  const current = tableUiStore.getState().roulette;
  tableUiStore.setState({ roulette: { ...current, ...patch } });
}

/** Waits `ms`. A skip ends the wait early when `skippable`. Resolves false if the run was stopped. */
function wait(id: number, ms: number, skippable: boolean): Promise<boolean> {
  return new Promise((resolve) => {
    if (id !== run) return resolve(false);
    if (skippable && skipRequested) return resolve(true);
    const done = () => {
      clearTimeout(timer);
      if (wake === done) wake = undefined;
      resolve(id === run);
    };
    const timer = setTimeout(done, ms);
    if (skippable) wake = done;
  });
}

function randomInt(n: number): number {
  return Math.floor(Math.random() * n);
}

export function startRoulette(layout: TableLayout, playerCount: number, reduceMotion: boolean) {
  const id = ++run;
  skipRequested = false;
  wake = undefined;
  tableUiStore.setState({ roulette: { ...IDLE_ROULETTE, phase: 'spinning' } });
  const game = gameStore.getState().game;
  if (game) Telemetry.startingPlayerRouletteStarted(game, playerCount);
  void sequence(id, layout, playerCount, reduceMotion);
}

async function sequence(
  id: number,
  layout: TableLayout,
  playerCount: number,
  reduceMotion: boolean,
) {
  const remaining = new Set(Array.from({ length: playerCount }, (_, i) => i));
  while (remaining.size > 1) {
    const ring = rouletteRing(layout, remaining);
    if (ring.length < 2) break;
    const pool = [...remaining];
    const loser = pool[randomInt(pool.length)];
    const quip = randomGoLastQuip();

    setRoulette({ phase: 'spinning', pulseSeat: undefined });
    if (reduceMotion) {
      setRoulette({ pulseSeat: loser });
    } else {
      for (const step of spinPlan(ring, randomInt(ring.length), loser)) {
        if (skipRequested) break;
        setRoulette({ pulseSeat: step.seatIndex });
        if (step.waitMs > 0 && !(await wait(id, step.waitMs, true))) return;
      }
    }
    if (id !== run) return;

    // Land: the seat dims and its quip appears.
    const atOnce = reduceMotion || skipRequested;
    const r = tableUiStore.getState().roulette;
    setRoulette({
      phase: 'quip',
      pulseSeat: undefined,
      quips: { ...r.quips, [loser]: quip },
      quipShownAtOnce: { ...r.quipShownAtOnce, [loser]: atOnce },
    });
    tapFeedback();
    const landedOn = gameStore.getState().game;
    if (landedOn) Telemetry.startingPlayerRouletteRoundLanded(landedOn, loser, remaining.size);

    if (atOnce) {
      if (!(await wait(id, ROULETTE_QUICK_HOLD_MS, false))) return;
    } else {
      // Words appear on the UI thread; a skip shows the rest at once.
      const revealed = await wait(id, quipRevealMs(quip), true);
      if (!revealed) return;
      if (skipRequested) {
        const now = tableUiStore.getState().roulette;
        setRoulette({ quipShownAtOnce: { ...now.quipShownAtOnce, [loser]: true } });
      }
      if (!(await wait(id, ROULETTE_QUIP_HOLD_MS, false))) return;
    }

    remaining.delete(loser);
    skipRequested = false;
    if (remaining.size > 1 && !(await wait(id, ROULETTE_ROUND_GAP_MS, false))) return;
  }
  if (id !== run) return;
  const [winner] = [...remaining];
  setRoulette({ phase: 'winner', pulseSeat: undefined, winnerSeat: winner });
  const done = gameStore.getState().game;
  if (done && winner !== undefined) Telemetry.startingPlayerRouletteCompleted(done, winner);
  successFeedback();
}

/** Tap during the roulette: skip to this round's result, or close it at the end. */
export function tapRoulette(): void {
  const phase = tableUiStore.getState().roulette.phase;
  if (phase === 'winner') {
    stopRoulette();
    return;
  }
  if (phase === 'spinning' || phase === 'quip') {
    skipRequested = true;
    wake?.();
  }
}

export function stopRoulette(): void {
  run++;
  skipRequested = false;
  wake?.();
  wake = undefined;
  if (tableUiStore.getState().roulette.phase !== 'idle') {
    tableUiStore.setState({ roulette: IDLE_ROULETTE });
  }
}
