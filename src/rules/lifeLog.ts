/**
 * Life log: a short, local list of life changes in the game being played
 * ("Ana: 34 → 29 (-5)"), so an accidental bump or a wrong total can be spotted and fixed.
 * New in the rebuild (Casper's request for step 9); the Swift app has no log.
 *
 * Quick changes to one seat count as one line, like the tap burst chip on the seat: taps or a
 * hold on the same seat keep adding to the newest line while they come less than
 * LIFE_LOG_MERGE_MS apart. Changes that cancel out (-1 then +1) remove the line.
 * Only the current game is kept; a restart, rematch or new game starts an empty log.
 */
import { sideName, sideOf } from './teams';
import type { GameState } from './types';

export type LifeLogEntry = {
  id: string;
  playerId: string;
  /** Seat name when the change happened. */
  name: string;
  from: number;
  to: number;
  /** ms since epoch: first change in this line. */
  at: number;
  /** ms since epoch: last change folded into this line. */
  updatedAt: number;
};

/** The log keeps this many lines, newest last. */
export const LIFE_LOG_LIMIT = 50;

/** Same seat within this gap: one line. Matches the tap burst chip (1.3 s idle + 5 s grace). */
export const LIFE_LOG_MERGE_MS = 6300;

export type LifeLogEnv = { now: () => number; newId: () => string };

/**
 * The log after a change from `previous` to `next`. A new match session (restart, rematch)
 * starts an empty log; the life resets that come with it are not logged.
 */
export function noteLifeChanges(
  log: readonly LifeLogEntry[],
  previous: GameState,
  next: GameState,
  env: LifeLogEnv,
): LifeLogEntry[] {
  if (next.sessionId !== previous.sessionId) return [];
  const before = new Map(previous.players.map((p) => [p.id, p.currentLife]));
  const out = log.slice();
  for (const [seat, p] of next.players.entries()) {
    const from = before.get(p.id);
    if (from === undefined || from === p.currentLife) continue;
    // Two-Headed Giant: one line per team, under the first seat, named "Ana & Ben".
    const side = sideOf(next, seat);
    if (side[0] !== seat) continue;
    const name = sideName(next, side);
    const now = env.now();
    const last = out[out.length - 1];
    if (last && last.playerId === p.id && now - last.updatedAt < LIFE_LOG_MERGE_MS) {
      if (last.from === p.currentLife) out.pop();
      else out[out.length - 1] = { ...last, to: p.currentLife, name, updatedAt: now };
      continue;
    }
    out.push({
      id: env.newId(),
      playerId: p.id,
      name,
      from,
      to: p.currentLife,
      at: now,
      updatedAt: now,
    });
  }
  return out.length > LIFE_LOG_LIMIT ? out.slice(out.length - LIFE_LOG_LIMIT) : out;
}

/** "34 → 29 (-5)" */
export function lifeLogChange(entry: Pick<LifeLogEntry, 'from' | 'to'>): string {
  const delta = entry.to - entry.from;
  return `${entry.from} → ${entry.to} (${delta > 0 ? '+' : ''}${delta})`;
}

/** Reads a saved log for `sessionId`; anything else (another game, damaged data) is empty. */
export function restoreLifeLog(raw: unknown, sessionId: string): LifeLogEntry[] {
  if (!raw || typeof raw !== 'object') return [];
  const o = raw as { sessionId?: unknown; entries?: unknown };
  if (o.sessionId !== sessionId || !Array.isArray(o.entries)) return [];
  return o.entries.filter(isEntry).slice(-LIFE_LOG_LIMIT);
}

function isEntry(v: unknown): v is LifeLogEntry {
  if (!v || typeof v !== 'object') return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.playerId === 'string' &&
    typeof e.name === 'string' &&
    typeof e.from === 'number' &&
    typeof e.to === 'number' &&
    typeof e.at === 'number' &&
    typeof e.updatedAt === 'number'
  );
}
