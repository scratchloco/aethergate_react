/** Saved pods (groups of players). Ported from `PodGroup` / `PodSeatEntry` in `PlayerProfileModels.swift`. */
import { asc, eq, inArray } from 'drizzle-orm';

import { MAX_PLAYERS, MIN_PLAYERS, randomId } from '../rules';
import type { AppDb } from './db';
import { podGroups, podSeats } from './schema';

export const DEFAULT_POD_NAME = 'Tuesday pod';

export type Pod = {
  id: string;
  name: string;
  /** ms since epoch */
  createdAt: number;
  /** One entry per seat in order; `undefined` is an empty seat. */
  seatProfileIds: (string | undefined)[];
};

export type PodInput = {
  id?: string;
  name: string;
  seatProfileIds: (string | undefined)[];
};

/** Linked players in seat order, empty seats skipped. This is who sits down when the pod starts. */
export function podPlayerIds(pod: Pod): string[] {
  return pod.seatProfileIds.filter((id): id is string => id !== undefined);
}

/** Every pod, A to Z by name. */
export function listPods(db: AppDb): Pod[] {
  const groups = db.select().from(podGroups).orderBy(asc(podGroups.name)).all();
  if (groups.length === 0) return [];
  const seats = db
    .select()
    .from(podSeats)
    .where(
      inArray(
        podSeats.podId,
        groups.map((g) => g.id),
      ),
    )
    .orderBy(asc(podSeats.sortIndex))
    .all();
  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    createdAt: g.createdAt,
    seatProfileIds: seats.filter((s) => s.podId === g.id).map((s) => s.profileId ?? undefined),
  }));
}

export function getPod(db: AppDb, id: string): Pod | undefined {
  const g = db.select().from(podGroups).where(eq(podGroups.id, id)).get();
  if (!g) return undefined;
  const seats = db
    .select()
    .from(podSeats)
    .where(eq(podSeats.podId, id))
    .orderBy(asc(podSeats.sortIndex))
    .all();
  return {
    id: g.id,
    name: g.name,
    createdAt: g.createdAt,
    seatProfileIds: seats.map((s) => s.profileId ?? undefined),
  };
}

/**
 * Creates or updates a pod. Saving replaces all its seats. The seat count is kept to
 * 2 to 6; an empty name becomes "Tuesday pod".
 */
export function savePod(db: AppDb, input: PodInput, now: () => number = Date.now): Pod {
  const id = input.id ?? randomId();
  const name = input.name.trim() || DEFAULT_POD_NAME;
  const seats = input.seatProfileIds.slice(0, MAX_PLAYERS);
  while (seats.length < MIN_PLAYERS) seats.push(undefined);
  db.transaction((tx) => {
    const existing = tx.select().from(podGroups).where(eq(podGroups.id, id)).get();
    if (existing) {
      tx.update(podGroups).set({ name }).where(eq(podGroups.id, id)).run();
    } else {
      tx.insert(podGroups).values({ id, name, createdAt: now() }).run();
    }
    tx.delete(podSeats).where(eq(podSeats.podId, id)).run();
    tx.insert(podSeats)
      .values(
        seats.map((profileId, sortIndex) => ({
          podId: id,
          sortIndex,
          profileId: profileId ?? null,
        })),
      )
      .run();
  });
  return getPod(db, id)!;
}

export function deletePod(db: AppDb, id: string): void {
  db.delete(podGroups).where(eq(podGroups.id, id)).run();
}
