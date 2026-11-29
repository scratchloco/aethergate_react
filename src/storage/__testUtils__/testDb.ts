import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

import type { AppDb } from '../db';
import { migrate } from '../migrations';

/** A fresh in-memory database with the app's tables, for tests. */
export function testDb(): { db: AppDb; raw: Database.Database } {
  const raw = new Database(':memory:');
  raw.pragma('foreign_keys = ON');
  migrate({
    exec: (sql) => void raw.exec(sql),
    getUserVersion: () => raw.pragma('user_version', { simple: true }) as number,
  });
  return { db: drizzle(raw) as unknown as AppDb, raw };
}
