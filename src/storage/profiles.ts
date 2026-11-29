/**
 * Saved players ("Pod People"). Ported from `PlayerProfileModels.swift`.
 * Career numbers are read here but only match recording (`matches.ts`) changes them.
 */
import { asc, eq } from 'drizzle-orm';

import { DEFAULT_ORANGE, randomId, type CareerStats, type RGB, type SeatProfile } from '../rules';
import type { AppDb } from './db';
import { playerProfiles } from './schema';

export const CORE_PLAYER_DEFAULT_NAME = 'Me';

export type PlayerProfile = SeatProfile & {
  isCore: boolean;
  favoriteCommanders: string[];
  deckLinks: string[];
  career: CareerStats;
};

/** What the player editor saves. Career numbers are never part of it. */
export type PlayerProfileInput = {
  id?: string;
  displayName: string;
  isCore?: boolean;
  favoriteCommanders?: string[];
  deckLinks?: string[];
  seatStroke?: RGB;
  seatText?: RGB;
  seatTextMatchesStroke?: boolean;
};

type Row = typeof playerProfiles.$inferSelect;

// ---- Lists stored as text ----

/** Trimmed, empty dropped, duplicates (ignoring case) dropped, order kept. */
export function normalizeFavoriteCommanders(names: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const name = raw.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

/** Adding from a seat: append, clean up, then sort A to Z (like the Swift app). */
export function addFavoriteFromSeat(names: readonly string[], name: string): string[] {
  return normalizeFavoriteCommanders([...names, name]).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' }),
  );
}

/** Reads the stored list: a JSON array, or old delimited text (comma, semicolon, newline). */
export function decodeFavoriteCommanders(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return normalizeFavoriteCommanders(
          parsed.filter((v): v is string => typeof v === 'string'),
        );
      }
    } catch {
      // Not JSON after all; read it as delimited text below.
    }
  }
  return normalizeFavoriteCommanders(trimmed.split(/[,;\n]/));
}

export function normalizeDeckLinks(links: readonly string[]): string[] {
  return links.map((l) => l.trim()).filter((l) => l.length > 0);
}

function decodeDeckLinks(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? normalizeDeckLinks(parsed.filter((v): v is string => typeof v === 'string'))
      : [];
  } catch {
    return [];
  }
}

// ---- Rows ----

function fromRow(r: Row): PlayerProfile {
  const stroke = { r: r.strokeR, g: r.strokeG, b: r.strokeB };
  return {
    id: r.id,
    displayName: r.displayName,
    isCore: r.isCore,
    favoriteCommanders: decodeFavoriteCommanders(r.favoriteCommanders),
    deckLinks: decodeDeckLinks(r.deckLinks),
    seatStroke: stroke,
    seatText: r.textMatchesStroke ? { ...stroke } : { r: r.textR, g: r.textG, b: r.textB },
    seatTextMatchesStroke: r.textMatchesStroke,
    career: {
      matchesPlayed: r.careerMatchesPlayed,
      wins: r.careerWins,
      losses: r.careerLosses,
      sumFinishPlace: r.careerSumFinishPlace,
      matchesWithPlacement: r.careerMatchesWithPlacement,
    },
  };
}

/** Every saved player, A to Z by name. */
export function listProfiles(db: AppDb): PlayerProfile[] {
  return db
    .select()
    .from(playerProfiles)
    .orderBy(asc(playerProfiles.displayName))
    .all()
    .map(fromRow);
}

export function getProfile(db: AppDb, id: string): PlayerProfile | undefined {
  const row = db.select().from(playerProfiles).where(eq(playerProfiles.id, id)).get();
  return row ? fromRow(row) : undefined;
}

export function getCoreProfile(db: AppDb): PlayerProfile | undefined {
  const row = db.select().from(playerProfiles).where(eq(playerProfiles.isCore, true)).get();
  return row ? fromRow(row) : undefined;
}

/**
 * Creates or updates a player from the editor. Never changes career numbers.
 * Marking a player as core takes the flag away from the previous core player.
 * Returns the saved player, or undefined when the name is empty.
 */
export function saveProfile(db: AppDb, input: PlayerProfileInput): PlayerProfile | undefined {
  const displayName = input.displayName.trim();
  if (!displayName) return undefined;
  const id = input.id ?? randomId();
  const stroke = input.seatStroke ?? DEFAULT_ORANGE;
  const matches = input.seatTextMatchesStroke ?? true;
  const text = matches ? stroke : (input.seatText ?? DEFAULT_ORANGE);
  const values = {
    displayName,
    favoriteCommanders: JSON.stringify(normalizeFavoriteCommanders(input.favoriteCommanders ?? [])),
    deckLinks: JSON.stringify(normalizeDeckLinks(input.deckLinks ?? [])),
    strokeR: stroke.r,
    strokeG: stroke.g,
    strokeB: stroke.b,
    textR: text.r,
    textG: text.g,
    textB: text.b,
    textMatchesStroke: matches,
  };
  db.transaction((tx) => {
    const existing = tx.select().from(playerProfiles).where(eq(playerProfiles.id, id)).get();
    const isCore = input.isCore ?? existing?.isCore ?? false;
    if (isCore) {
      tx.update(playerProfiles).set({ isCore: false }).where(eq(playerProfiles.isCore, true)).run();
    }
    if (existing) {
      tx.update(playerProfiles)
        .set({ ...values, isCore })
        .where(eq(playerProfiles.id, id))
        .run();
    } else {
      tx.insert(playerProfiles)
        .values({ id, ...values, isCore })
        .run();
    }
  });
  return getProfile(db, id);
}

/** Saves only the favorites list (commander picker, seat menu). */
export function setFavoriteCommanders(db: AppDb, id: string, names: readonly string[]): void {
  db.update(playerProfiles)
    .set({ favoriteCommanders: JSON.stringify(normalizeFavoriteCommanders(names)) })
    .where(eq(playerProfiles.id, id))
    .run();
}

/** Deletes a player. The core "Me" player cannot be deleted. Pod seats become empty. */
export function deleteProfile(db: AppDb, id: string): boolean {
  const existing = getProfile(db, id);
  if (!existing || existing.isCore) return false;
  db.delete(playerProfiles).where(eq(playerProfiles.id, id)).run();
  return true;
}

/** On start: exactly one core player. Creates "Me" if there is none; with several, keeps the first. */
export function ensureCorePlayer(db: AppDb): PlayerProfile {
  db.transaction((tx) => {
    const cores = tx
      .select({ id: playerProfiles.id })
      .from(playerProfiles)
      .where(eq(playerProfiles.isCore, true))
      .all();
    if (cores.length === 0) {
      tx.insert(playerProfiles)
        .values({
          id: randomId(),
          displayName: CORE_PLAYER_DEFAULT_NAME,
          isCore: true,
          strokeR: DEFAULT_ORANGE.r,
          strokeG: DEFAULT_ORANGE.g,
          strokeB: DEFAULT_ORANGE.b,
          textR: DEFAULT_ORANGE.r,
          textG: DEFAULT_ORANGE.g,
          textB: DEFAULT_ORANGE.b,
        })
        .run();
      return;
    }
    for (const extra of cores.slice(1)) {
      tx.update(playerProfiles).set({ isCore: false }).where(eq(playerProfiles.id, extra.id)).run();
    }
  });
  return getCoreProfile(db)!;
}
