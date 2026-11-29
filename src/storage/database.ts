/**
 * Opens the app's database on the phone. If the file cannot be opened or migrated,
 * falls back to an in-memory database (like the Swift app) so the app still starts;
 * nothing is saved in that case.
 */
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import type { AppDb } from './db';
import { migrate } from './migrations';

export const DATABASE_NAME = 'aethergate.db';

export type OpenedDatabase = { db: AppDb; inMemory: boolean };

function prepare(client: SQLiteDatabase): AppDb {
  client.execSync('PRAGMA foreign_keys = ON');
  client.execSync('PRAGMA journal_mode = WAL');
  migrate({
    exec: (sql) => client.execSync(sql),
    getUserVersion: () =>
      client.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0,
  });
  return drizzle(client) as unknown as AppDb;
}

export function openAppDatabase(): OpenedDatabase {
  try {
    return { db: prepare(openDatabaseSync(DATABASE_NAME)), inMemory: false };
  } catch (e) {
    console.error('[storage] Could not open the database; using a temporary one.', e);
    return { db: prepare(openDatabaseSync(':memory:')), inMemory: true };
  }
}
