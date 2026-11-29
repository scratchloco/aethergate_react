/**
 * Database migrations. Each entry moves the database up one version; the version
 * number is kept in SQLite's `user_version`. Never edit a shipped entry: add a new one.
 * The tables must match `schema.ts` (checked by storage tests).
 */
export const MIGRATIONS: readonly (readonly string[])[] = [
  // 1: first version (players, pods, finished games, commander stats).
  [
    `CREATE TABLE player_profiles (
      id TEXT PRIMARY KEY NOT NULL,
      display_name TEXT NOT NULL,
      is_core INTEGER NOT NULL DEFAULT 0,
      favorite_commanders TEXT NOT NULL DEFAULT '[]',
      deck_links TEXT NOT NULL DEFAULT '[]',
      stroke_r REAL NOT NULL,
      stroke_g REAL NOT NULL,
      stroke_b REAL NOT NULL,
      text_r REAL NOT NULL,
      text_g REAL NOT NULL,
      text_b REAL NOT NULL,
      text_matches_stroke INTEGER NOT NULL DEFAULT 1,
      career_matches_played INTEGER NOT NULL DEFAULT 0,
      career_wins INTEGER NOT NULL DEFAULT 0,
      career_losses INTEGER NOT NULL DEFAULT 0,
      career_sum_finish_place INTEGER NOT NULL DEFAULT 0,
      career_matches_with_placement INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE pod_groups (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE pod_seats (
      pod_id TEXT NOT NULL REFERENCES pod_groups(id) ON DELETE CASCADE,
      sort_index INTEGER NOT NULL,
      profile_id TEXT REFERENCES player_profiles(id) ON DELETE SET NULL,
      PRIMARY KEY (pod_id, sort_index)
    )`,
    `CREATE TABLE recorded_matches (
      id TEXT PRIMARY KEY NOT NULL,
      session_id TEXT NOT NULL UNIQUE,
      started_at INTEGER NOT NULL,
      ended_at INTEGER NOT NULL,
      winner_seat_index INTEGER NOT NULL,
      winner_player_id TEXT NOT NULL,
      pod_group_id TEXT,
      result_kind TEXT
    )`,
    `CREATE INDEX recorded_matches_ended_at ON recorded_matches (ended_at)`,
    `CREATE TABLE recorded_match_seats (
      match_id TEXT NOT NULL REFERENCES recorded_matches(id) ON DELETE CASCADE,
      sort_index INTEGER NOT NULL,
      player_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      linked_profile_id TEXT,
      commander_card_id TEXT,
      commander_name TEXT,
      starting_life INTEGER NOT NULL,
      final_life INTEGER NOT NULL,
      toxic_poison INTEGER NOT NULL,
      lost_to_commander_damage INTEGER NOT NULL,
      lost_to_toxic_poison INTEGER NOT NULL,
      finish_place INTEGER,
      PRIMARY KEY (match_id, sort_index)
    )`,
    `CREATE TABLE commander_career_stats (
      key TEXT PRIMARY KEY NOT NULL,
      profile_id TEXT NOT NULL,
      commander_card_id TEXT NOT NULL,
      commander_name TEXT NOT NULL,
      games_played INTEGER NOT NULL DEFAULT 0,
      wins_with INTEGER NOT NULL DEFAULT 0,
      losses_with INTEGER NOT NULL DEFAULT 0,
      losses_to INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE INDEX commander_career_stats_profile ON commander_career_stats (profile_id)`,
  ],
  // 2: deck links removed from players (step 13); saved links are dropped with the column.
  [`ALTER TABLE player_profiles DROP COLUMN deck_links`],
];

/** The small piece of a SQLite connection that migrations need. Both the phone and test drivers fit it. */
export type SqlRunner = {
  /** Runs one statement that returns no rows. */
  exec: (sql: string) => void;
  /** Reads SQLite's `user_version`. */
  getUserVersion: () => number;
};

/** Brings the database up to the latest version. Each step runs in its own transaction. */
export function migrate(runner: SqlRunner): number {
  let version = runner.getUserVersion();
  if (version > MIGRATIONS.length) {
    throw new Error(`Database version ${version} is newer than this app (${MIGRATIONS.length}).`);
  }
  while (version < MIGRATIONS.length) {
    const steps = MIGRATIONS[version];
    runner.exec('BEGIN');
    try {
      for (const statement of steps) runner.exec(statement);
      runner.exec(`PRAGMA user_version = ${version + 1}`);
      runner.exec('COMMIT');
    } catch (e) {
      runner.exec('ROLLBACK');
      throw e;
    }
    version += 1;
  }
  return version;
}
