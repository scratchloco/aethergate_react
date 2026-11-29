/**
 * Database tables for players, pods, finished games and stats.
 * Same fields as the Swift app's SwiftData models (docs/blueprint/04-settings-and-data.md).
 * The SQL that creates them lives in `migrations.ts`; a test checks the two agree.
 */
import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const playerProfiles = sqliteTable('player_profiles', {
  id: text('id').primaryKey(),
  displayName: text('display_name').notNull(),
  isCore: integer('is_core', { mode: 'boolean' }).notNull().default(false),
  /** JSON array of names. */
  favoriteCommanders: text('favorite_commanders').notNull().default('[]'),
  /** JSON array of URLs. */
  deckLinks: text('deck_links').notNull().default('[]'),
  strokeR: real('stroke_r').notNull(),
  strokeG: real('stroke_g').notNull(),
  strokeB: real('stroke_b').notNull(),
  textR: real('text_r').notNull(),
  textG: real('text_g').notNull(),
  textB: real('text_b').notNull(),
  textMatchesStroke: integer('text_matches_stroke', { mode: 'boolean' }).notNull().default(true),
  careerMatchesPlayed: integer('career_matches_played').notNull().default(0),
  careerWins: integer('career_wins').notNull().default(0),
  careerLosses: integer('career_losses').notNull().default(0),
  careerSumFinishPlace: integer('career_sum_finish_place').notNull().default(0),
  careerMatchesWithPlacement: integer('career_matches_with_placement').notNull().default(0),
});

export const podGroups = sqliteTable('pod_groups', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const podSeats = sqliteTable(
  'pod_seats',
  {
    podId: text('pod_id')
      .notNull()
      .references(() => podGroups.id, { onDelete: 'cascade' }),
    sortIndex: integer('sort_index').notNull(),
    profileId: text('profile_id').references(() => playerProfiles.id, { onDelete: 'set null' }),
  },
  (t) => [primaryKey({ columns: [t.podId, t.sortIndex] })],
);

export const recordedMatches = sqliteTable(
  'recorded_matches',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id').notNull().unique(),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at').notNull(),
    winnerSeatIndex: integer('winner_seat_index').notNull(),
    winnerPlayerId: text('winner_player_id').notNull(),
    podGroupId: text('pod_group_id'),
    resultKind: text('result_kind'),
  },
  (t) => [index('recorded_matches_ended_at').on(t.endedAt)],
);

export const recordedMatchSeats = sqliteTable(
  'recorded_match_seats',
  {
    matchId: text('match_id')
      .notNull()
      .references(() => recordedMatches.id, { onDelete: 'cascade' }),
    sortIndex: integer('sort_index').notNull(),
    playerId: text('player_id').notNull(),
    displayName: text('display_name').notNull(),
    linkedProfileId: text('linked_profile_id'),
    commanderCardId: text('commander_card_id'),
    commanderName: text('commander_name'),
    startingLife: integer('starting_life').notNull(),
    finalLife: integer('final_life').notNull(),
    toxicPoison: integer('toxic_poison').notNull(),
    lostToCommanderDamage: integer('lost_to_commander_damage', { mode: 'boolean' }).notNull(),
    lostToToxicPoison: integer('lost_to_toxic_poison', { mode: 'boolean' }).notNull(),
    finishPlace: integer('finish_place'),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.sortIndex] })],
);

export const commanderCareerStats = sqliteTable(
  'commander_career_stats',
  {
    key: text('key').primaryKey(),
    profileId: text('profile_id').notNull(),
    commanderCardId: text('commander_card_id').notNull(),
    commanderName: text('commander_name').notNull(),
    gamesPlayed: integer('games_played').notNull().default(0),
    winsWith: integer('wins_with').notNull().default(0),
    lossesWith: integer('losses_with').notNull().default(0),
    lossesTo: integer('losses_to').notNull().default(0),
  },
  (t) => [index('commander_career_stats_profile').on(t.profileId)],
);
