import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

/**
 * A Drizzle database. On the phone it wraps expo-sqlite (`database.ts`); in tests it
 * wraps an in-memory better-sqlite3 database. Both are synchronous, so repositories are too.
 */
export type AppDb = BaseSQLiteDatabase<'sync', unknown>;
