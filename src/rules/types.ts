/**
 * Game table data shapes. Ported from `Player.swift` and `GameState.swift`
 * (see docs/blueprint/02-game-rules.md).
 *
 * Everything here is plain JSON (no Dates, Maps or Sets) so a game in progress
 * can be saved and restored as-is (blueprint decision 3).
 */

/** sRGB color, each channel 0..1. */
export type RGB = { r: number; g: number; b: number };

/** Matches the theme accent (#FF9F0A). */
export const DEFAULT_ORANGE: RGB = { r: 1, g: 159 / 255, b: 10 / 255 };

/** One card chosen for a seat (commander, partner or background), captured from Scryfall. */
export type SeatCard = {
  cardId: string;
  name: string;
  artCropUrl?: string;
  /** Scryfall color identity, e.g. ["W", "U"]. */
  colorIdentity: string[];
  /** Scryfall keywords, used to detect Partner / Background. */
  keywords: string[];
};

export type Player = {
  /** Stable while seats move. */
  id: string;
  linkedProfileId?: string;
  name: string;
  currentLife: number;
  startingLife: number;
  seatStroke: RGB;
  seatText: RGB;
  seatTextMatchesStroke: boolean;
  /** Lost to 21+ commander damage from one commander (independent of life). */
  lostToCommanderDamage: boolean;
  toxicPoison: number;
  /** Lost to 10+ poison (independent of life). */
  lostToToxicPoison: boolean;
  /** Waiting on "Did you Die?". A pending seat still counts as standing. */
  deathConfirmationPending: boolean;
  commander?: SeatCard;
  partner?: SeatCard;
  background?: SeatCard;
  /**
   * Split mid-game with Seat options > Add Partner: this seat's damage is now tracked
   * per commander (slot 0 and slot 1). Every seat starts unsplit; resets clear it.
   */
  commanderSplit?: boolean;
  /**
   * Two-Headed Giant: out because a teammate lost to commander damage or poison
   * (CR 810.8a, a team wins and loses together). Life alone needs no flag: it is shared.
   */
  lostWithTeam?: boolean;
};

/**
 * Two-Headed Giant team pools, one entry per team (seats 0+1, 2+3, 4+5).
 * Each teammate's `currentLife` and `toxicPoison` mirror their team's entry.
 */
export type TeamPools = { life: number[]; poison: number[] };

/** Commander damage slots: 0 = main commander, 1 = partner (only when the source has a partner or was split). */
export type CommanderSlot = 0 | 1;
export type Slots = { 0?: number; 1?: number };

/** sourceId -> targetId -> slots */
export type CommanderDamageMap = Record<string, Record<string, Slots>>;

export type CommanderDamageMode =
  /** Swipe left/right on a seat: edit every source's damage toward this target. */
  | { kind: 'incoming'; targetIndex: number }
  /** Swipe down on a seat: edit this source's damage toward every other seat. */
  | { kind: 'outgoing'; sourceIndex: number };

export type VictoryAnnouncement = { seatIndex: number; playerName: string; playerId: string };

/** The whole table, taken just before a change that knocked a player out (used by Revive). */
export type Snapshot = {
  players: Player[];
  commanderDamage: CommanderDamageMap;
  deathQuips: Record<string, string>;
};

export type GameState = {
  /** 2 to 6 seats, in seat order. */
  players: Player[];
  /** One id per match session (new on launch, rematch, restart). */
  sessionId: string;
  /** ms since epoch */
  matchStartedAt: number;
  /** Last life change, damage, resign, revive, etc. (ms since epoch). Drives the pace nudge. */
  lastTableActivityAt: number;
  activePodGroupId?: string;
  /** Bumps after every change that might end the match; recording watches it. */
  matchLifecycleTick: number;
  victory?: VictoryAnnouncement;
  /** Seats whose options grid is open. Each seat opens and closes its own. */
  expandedSeatOptionsIndices: number[];
  /** Seats that flash after a swap; cleared by `clearSeatSwapFlash` after SEAT_SWAP_FLASH_MS. */
  seatSwapFlashIndices: number[];
  seatSwapFlashGeneration: number;
  commanderDamage: CommanderDamageMap;
  commanderDamageMode?: CommanderDamageMode;
  /** Incoming mode: source seat index -> draft slots toward the target. */
  draftBySourceIndex: Record<number, Slots>;
  /** Outgoing mode: target seat index -> draft slots from the source. */
  draftByTargetIndex: Record<number, Slots>;
  /** Seats editing their own poison: seat index -> poison draft. Several seats can edit at once. */
  toxicDrafts: Record<number, number>;
  /** Reorder handles hide after the first damage until the next reset. */
  reorderHandlesHidden: boolean;
  /** Player ids, oldest knockout first. The winner is never listed. */
  eliminationOrder: string[];
  matchReviveCount: number;
  matchResignCount: number;
  /** Taunt shown while a seat is knocked out, by player id. */
  deathQuips: Record<string, string>;
  /** Revive points, by player id. Treat as private. */
  reviveSnapshots: Record<string, Snapshot>;
  /** With Auto-death off: the revive point to use once "Did you Die?" is confirmed. Treat as private. */
  pendingDeathSnapshots: Record<string, Snapshot>;
  /** Set while playing Two-Headed Giant (4 or 6 seats, neighbors paired into teams). */
  twoHeadedGiant?: TeamPools;
};

/**
 * What the rules need from outside. The Swift app read these from globals
 * (`AppSettings.shared`, `Date()`, `UUID()`); here they are passed in so tests control them.
 */
export type RulesEnv = {
  /** Settings > Auto-death. When on, reaching 0 life knocks a player out without asking. */
  autoDeath: boolean;
  randomDeathQuip: () => string;
  now: () => number;
  newId: () => string;
};
