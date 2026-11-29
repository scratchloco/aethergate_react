/**
 * What is open over the play table: the Menu, "Who won?", the shortcut wheel, dice, the
 * countdown, the pace nudge and the go-first roulette. Port of the overlay flags in
 * `ContentView.swift`. Kept apart from the game itself, so nothing here is saved.
 */
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

/** Resets that ask "Who won?" first when the game is not over. */
export type PendingReset = 'restart' | 'rematch' | 'newGame' | 'returnHome';

/** Features whose screens arrive in later steps. */
export type ComingSoon = 'commander';

/** A sheet opened from a seat's options: pick a saved player, or the seat's colors. */
export type SeatSheet = { kind: 'profile' | 'color'; seatIndex: number };

export type RoulettePhase = 'idle' | 'spinning' | 'quip' | 'winner';

export type RouletteState = {
  phase: RoulettePhase;
  /** Seat the highlight is on while spinning. */
  pulseSeat?: number;
  /** Seats that go last, with their quip. */
  quips: Record<number, string>;
  /** Seats whose quip shows all at once (Reduce Motion or a skip). */
  quipShownAtOnce: Record<number, boolean>;
  winnerSeat?: number;
};

export type HintState = {
  running: boolean;
  /** Seat whose options grid is peeking half way. */
  peekSeat?: number;
  hubPulsing: boolean;
  /** The shortcut wheel preview is showing. */
  wheelPreview: boolean;
};

export const IDLE_HINT: HintState = { running: false, hubPulsing: false, wheelPreview: false };

export const IDLE_ROULETTE: RouletteState = { phase: 'idle', quips: {}, quipShownAtOnce: {} };

export type TableUi = {
  menuOpen: boolean;
  whoWon?: PendingReset;
  newGameOpen: boolean;
  /** Menu > Life log. */
  lifeLogOpen: boolean;
  comingSoon?: ComingSoon;
  seatSheet?: SeatSheet;
  wheelOpen: boolean;
  /** Dice popup; `rerollTick` goes up when a shake should roll again. */
  dice?: { rerollTick: number };
  /** Countdown length in seconds while it shows. */
  countdownSeconds?: number;
  /** Pace nudge text while it shows. */
  paceQuip?: string;
  roulette: RouletteState;
  /** Seat being dragged to a new place: its row draws above the others. */
  reorderLiftSeat?: number;
  /** First-time swipe hint, while it runs. */
  hint: HintState;
  /** Middle of the hub button on screen (portrait coordinates), once the seats are measured. */
  hubCenter?: { x: number; y: number };
};

const CLOSED: TableUi = {
  menuOpen: false,
  whoWon: undefined,
  newGameOpen: false,
  lifeLogOpen: false,
  comingSoon: undefined,
  seatSheet: undefined,
  wheelOpen: false,
  dice: undefined,
  countdownSeconds: undefined,
  paceQuip: undefined,
  roulette: IDLE_ROULETTE,
  reorderLiftSeat: undefined,
  hint: IDLE_HINT,
};

export const tableUiStore = createStore<TableUi>()(() => ({ ...CLOSED }));

export function useTableUi<T>(select: (ui: TableUi) => T): T {
  return useStore(tableUiStore, select);
}

export function setTableUi(patch: Partial<TableUi>): void {
  tableUiStore.setState(patch);
}

/** Closes everything (leaving the table). Keeps the hub position. */
export function resetTableUi(): void {
  tableUiStore.setState({ ...CLOSED });
}

/** Something sits over the table, so the pace nudge and shake-to-roll wait. */
export function isAnythingOpen(ui: TableUi): boolean {
  return (
    ui.menuOpen ||
    ui.whoWon !== undefined ||
    ui.newGameOpen ||
    ui.lifeLogOpen ||
    ui.comingSoon !== undefined ||
    ui.seatSheet !== undefined ||
    ui.wheelOpen ||
    ui.dice !== undefined ||
    ui.countdownSeconds !== undefined ||
    ui.paceQuip !== undefined ||
    ui.roulette.phase !== 'idle'
  );
}

/** What one seat shows for the roulette (plain values, for a shallow compare). */
export type RouletteSeatView = {
  pulsing: boolean;
  quip?: string;
  quipShownAtOnce: boolean;
  winner: boolean;
};

export function rouletteSeatView(r: RouletteState, index: number): RouletteSeatView {
  return {
    pulsing: r.phase === 'spinning' && r.pulseSeat === index,
    quip: r.quips[index],
    quipShownAtOnce: r.quipShownAtOnce[index] ?? false,
    winner: r.phase === 'winner' && r.winnerSeat === index,
  };
}

/**
 * Help's "Replay seat swipe hint": queued here (not saved) and run the next time the table
 * shows with nothing open over it. Swift: `AppSettings.seatSwipeHintReplayPending`.
 */
export const swipeHintReplayStore = createStore<{ pending: boolean }>()(() => ({
  pending: false,
}));

export function requestSwipeHintReplay(): void {
  swipeHintReplayStore.setState({ pending: true });
}

export function useSwipeHintReplayPending(): boolean {
  return useStore(swipeHintReplayStore, (s) => s.pending);
}
