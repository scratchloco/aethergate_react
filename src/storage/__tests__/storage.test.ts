/** Storage on an in-memory database: tables, players, pods, finished games and stats. */
import Database from 'better-sqlite3';
import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';

import {
  adjustLife,
  applyCommanderToSeat,
  createEnv,
  createGame,
  NO_WINNER_PLAYER_ID,
  revive,
  setLinkedProfile,
  type GameState,
  type RulesEnv,
} from '../../rules';
import {
  countMatches,
  getMatch,
  listCommanderStats,
  listMatches,
  recordEarlyEnd,
  syncMatchRecord,
} from '../matches';
import { MIGRATIONS, migrate } from '../migrations';
import { deletePod, getPod, listPods, podPlayerIds, savePod } from '../pods';
import {
  addFavoriteFromSeat,
  decodeFavoriteCommanders,
  deleteProfile,
  ensureCorePlayer,
  getCoreProfile,
  getProfile,
  listProfiles,
  saveProfile,
  setFavoriteCommanders,
} from '../profiles';
import * as schema from '../schema';
import { testDb } from '../__testUtils__/testDb';
import type { AppDb } from '../db';

function env(): RulesEnv {
  let id = 0;
  let clock = 1_000_000;
  return createEnv({ newId: () => `id-${++id}`, now: () => (clock += 1000) });
}

function knockOut(game: GameState, seat: number, e: RulesEnv): GameState {
  return adjustLife(game, seat, -game.players[seat].currentLife, e);
}

describe('migrations', () => {
  it('creates every table at the latest version and is safe to run again', () => {
    const { raw } = testDb();
    expect(raw.pragma('user_version', { simple: true })).toBe(MIGRATIONS.length);
    const again = migrate({
      exec: (sql) => void raw.exec(sql),
      getUserVersion: () => raw.pragma('user_version', { simple: true }) as number,
    });
    expect(again).toBe(MIGRATIONS.length);
  });

  it('matches the Drizzle schema column for column', () => {
    const { raw } = testDb();
    const tables = Object.values(schema) as SQLiteTable[];
    for (const table of tables) {
      const config = getTableConfig(table);
      const sqlColumns = (
        raw.pragma(`table_info(${config.name})`) as { name: string; notnull: number }[]
      )
        .map((c) => `${c.name}:${c.notnull}`)
        .sort();
      const schemaColumns = config.columns
        .map((c) => `${c.name}:${c.notNull || c.primary ? 1 : 0}`)
        .sort();
      expect({ table: config.name, columns: sqlColumns }).toEqual({
        table: config.name,
        columns: schemaColumns,
      });
    }
  });

  it('drops saved deck links from an older database and keeps the player', () => {
    const raw = new Database(':memory:');
    for (const sql of MIGRATIONS[0]) raw.exec(sql);
    raw.pragma('user_version = 1');
    raw.exec(
      `INSERT INTO player_profiles (id, display_name, deck_links, stroke_r, stroke_g, stroke_b, text_r, text_g, text_b)
       VALUES ('p1', 'Kim', '["https://moxfield.com/x"]', 1, 0.6, 0, 1, 0.6, 0)`,
    );
    migrate({
      exec: (sql) => void raw.exec(sql),
      getUserVersion: () => raw.pragma('user_version', { simple: true }) as number,
    });
    const columns = (raw.pragma('table_info(player_profiles)') as { name: string }[]).map(
      (c) => c.name,
    );
    expect(columns).not.toContain('deck_links');
    expect(raw.prepare('SELECT display_name FROM player_profiles').all()).toEqual([
      { display_name: 'Kim' },
    ]);
  });

  it('refuses a database from a newer app version', () => {
    const raw = new Database(':memory:');
    raw.pragma(`user_version = ${MIGRATIONS.length + 1}`);
    expect(() =>
      migrate({
        exec: (sql) => void raw.exec(sql),
        getUserVersion: () => raw.pragma('user_version', { simple: true }) as number,
      }),
    ).toThrow(/newer/);
  });

  it('rolls a failed step back completely', () => {
    const raw = new Database(':memory:');
    raw.exec('CREATE TABLE pod_groups (id TEXT)'); // clashes with step 1
    expect(() =>
      migrate({
        exec: (sql) => void raw.exec(sql),
        getUserVersion: () => raw.pragma('user_version', { simple: true }) as number,
      }),
    ).toThrow();
    expect(raw.pragma('user_version', { simple: true })).toBe(0);
    const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
    expect(tables).toEqual([{ name: 'pod_groups' }]);
  });
});

describe('players', () => {
  let db: AppDb;
  beforeEach(() => {
    db = testDb().db;
  });

  it('creates "Me" on first start and only once', () => {
    const me = ensureCorePlayer(db);
    expect(me.displayName).toBe('Me');
    expect(me.isCore).toBe(true);
    ensureCorePlayer(db);
    expect(listProfiles(db)).toHaveLength(1);
  });

  it('keeps only the first core player when there are several', () => {
    const a = saveProfile(db, { displayName: 'A' })!;
    const b = saveProfile(db, { displayName: 'B' })!;
    // Force two cores straight into the table (an old or damaged database).
    db.update(schema.playerProfiles).set({ isCore: true }).run();
    ensureCorePlayer(db);
    const cores = listProfiles(db).filter((p) => p.isCore);
    expect(cores).toHaveLength(1);
    expect([a.id, b.id]).toContain(cores[0].id);
  });

  it('marking someone as me moves the flag', () => {
    const me = ensureCorePlayer(db);
    const sam = saveProfile(db, { displayName: 'Sam', isCore: true })!;
    expect(getCoreProfile(db)?.id).toBe(sam.id);
    expect(getProfile(db, me.id)?.isCore).toBe(false);
  });

  it('never deletes the core player', () => {
    const me = ensureCorePlayer(db);
    expect(deleteProfile(db, me.id)).toBe(false);
    expect(getProfile(db, me.id)).toBeDefined();
  });

  it('lists A to Z, trims names and refuses empty ones', () => {
    saveProfile(db, { displayName: '  Zed ' });
    saveProfile(db, { displayName: 'amy' });
    expect(saveProfile(db, { displayName: '   ' })).toBeUndefined();
    expect(listProfiles(db).map((p) => p.displayName)).toEqual(['Zed', 'amy'].sort());
  });

  it('saves colors; text follows the outline when they match', () => {
    const red = { r: 1, g: 0, b: 0 };
    const blue = { r: 0, g: 0, b: 1 };
    const p = saveProfile(db, {
      displayName: 'Rae',
      seatStroke: red,
      seatText: blue,
      seatTextMatchesStroke: true,
    })!;
    expect(p.seatText).toEqual(red);
    const q = saveProfile(db, { ...p, seatText: blue, seatTextMatchesStroke: false })!;
    expect(q.seatStroke).toEqual(red);
    expect(q.seatText).toEqual(blue);
  });

  it('cleans favorites', () => {
    const p = saveProfile(db, {
      displayName: 'Kim',
      favoriteCommanders: [' Atraxa ', 'atraxa', '', 'Krenko'],
    })!;
    expect(p.favoriteCommanders).toEqual(['Atraxa', 'Krenko']);
    setFavoriteCommanders(db, p.id, addFavoriteFromSeat(p.favoriteCommanders, 'Edgar'));
    expect(getProfile(db, p.id)?.favoriteCommanders).toEqual(['Atraxa', 'Edgar', 'Krenko']);
  });

  it('still reads old delimited favorites', () => {
    expect(decodeFavoriteCommanders('Atraxa, Krenko;Edgar\nATRAXA')).toEqual([
      'Atraxa',
      'Krenko',
      'Edgar',
    ]);
    expect(decodeFavoriteCommanders('["Ur-Dragon"]')).toEqual(['Ur-Dragon']);
    expect(decodeFavoriteCommanders(null)).toEqual([]);
  });

  it('editing a player never changes their career numbers', () => {
    const p = saveProfile(db, { displayName: 'Lee' })!;
    db.update(schema.playerProfiles).set({ careerWins: 3, careerMatchesPlayed: 5 }).run();
    const edited = saveProfile(db, { id: p.id, displayName: 'Lee B' })!;
    expect(edited.career.wins).toBe(3);
    expect(edited.career.matchesPlayed).toBe(5);
  });
});

describe('pods', () => {
  let db: AppDb;
  beforeEach(() => {
    db = testDb().db;
  });

  it('saves seats in order, with empty seats', () => {
    const a = saveProfile(db, { displayName: 'A' })!;
    const b = saveProfile(db, { displayName: 'B' })!;
    const pod = savePod(db, { name: 'Friday', seatProfileIds: [a.id, undefined, b.id] });
    expect(pod.seatProfileIds).toEqual([a.id, undefined, b.id]);
    expect(podPlayerIds(pod)).toEqual([a.id, b.id]);
  });

  it('replaces all seats on save and keeps the count between 2 and 6', () => {
    const a = saveProfile(db, { displayName: 'A' })!;
    const pod = savePod(db, { name: '', seatProfileIds: [a.id] });
    expect(pod.name).toBe('Tuesday pod');
    expect(pod.seatProfileIds).toEqual([a.id, undefined]);
    const bigger = savePod(db, { id: pod.id, name: 'Big', seatProfileIds: Array(8).fill(a.id) });
    expect(bigger.seatProfileIds).toHaveLength(6);
    expect(listPods(db)).toHaveLength(1);
  });

  it('deleting a player empties their pod seats; deleting a pod removes its seats', () => {
    const a = saveProfile(db, { displayName: 'A' })!;
    const b = saveProfile(db, { displayName: 'B' })!;
    const pod = savePod(db, { name: 'P', seatProfileIds: [a.id, b.id] });
    deleteProfile(db, b.id);
    expect(getPod(db, pod.id)?.seatProfileIds).toEqual([a.id, undefined]);
    deletePod(db, pod.id);
    expect(getPod(db, pod.id)).toBeUndefined();
    expect(db.select().from(schema.podSeats).all()).toEqual([]);
  });
});

describe('finished games and stats', () => {
  let db: AppDb;
  let alice: string;
  let bob: string;
  let e: RulesEnv;
  let game: GameState;

  beforeEach(() => {
    db = testDb().db;
    alice = saveProfile(db, { displayName: 'Alice' })!.id;
    bob = saveProfile(db, { displayName: 'Bob' })!.id;
    e = env();
    game = createGame(e, { playerCount: 3, startingLife: 40 });
    game = setLinkedProfile(game, 0, alice);
    game = applyCommanderToSeat(game, 0, {
      cardId: 'atraxa',
      name: 'Atraxa',
      colorIdentity: [],
      keywords: [],
    });
    game = setLinkedProfile(game, 1, bob);
    game = applyCommanderToSeat(game, 1, {
      cardId: 'krenko',
      name: 'Krenko',
      colorIdentity: [],
      keywords: [],
    });
  });

  it('saves the game, its seats and every stat once one player is left', () => {
    game = knockOut(game, 2, e);
    expect(syncMatchRecord(db, game, e).recorded).toBeUndefined();
    game = knockOut(game, 1, e);
    const { recorded } = syncMatchRecord(db, game, e);
    expect(recorded?.winnerSeatIndex).toBe(0);

    const saved = getMatch(db, recorded!.id)!;
    expect(saved).toEqual(recorded);
    expect(saved.seats.map((s) => s.finishPlace)).toEqual([1, 2, 3]);

    expect(getProfile(db, alice)?.career).toEqual({
      matchesPlayed: 1,
      wins: 1,
      losses: 0,
      sumFinishPlace: 1,
      matchesWithPlacement: 1,
    });
    expect(getProfile(db, bob)?.career.losses).toBe(1);
    const bobStats = listCommanderStats(db, bob);
    expect(bobStats.find((s) => s.commanderCardId === 'krenko')?.lossesWith).toBe(1);
    expect(bobStats.find((s) => s.commanderCardId === 'atraxa')?.lossesTo).toBe(1);

    // Running again for the same session saves nothing new.
    expect(syncMatchRecord(db, game, e).recorded).toBeUndefined();
    expect(countMatches(db)).toBe(1);
  });

  it('takes the game and its stats back when a revive reopens it', () => {
    game = knockOut(game, 2, e);
    game = knockOut(game, 1, e);
    syncMatchRecord(db, game, e);
    game = revive(game, game.players[1].id, e);
    const { retracted } = syncMatchRecord(db, game, e);
    expect(retracted).toBeDefined();
    expect(countMatches(db)).toBe(0);
    expect(db.select().from(schema.recordedMatchSeats).all()).toEqual([]);
    expect(getProfile(db, alice)?.career.matchesPlayed).toBe(0);
    expect(getProfile(db, bob)?.career.losses).toBe(0);
    expect(listCommanderStats(db, bob).every((s) => s.lossesWith === 0 && s.lossesTo === 0)).toBe(
      true,
    );
  });

  it('saves an early end as a draw or with the picked winner', () => {
    game = adjustLife(game, 0, -5, e);
    const draw = recordEarlyEnd(db, game, { kind: 'draw' }, e)!;
    expect(draw.resultKind).toBe('draw');
    expect(draw.winnerPlayerId).toBe(NO_WINNER_PLAYER_ID);
    expect(getProfile(db, alice)?.career.wins).toBe(0);
    expect(getProfile(db, alice)?.career.matchesPlayed).toBe(1);
    // An early end is never taken back.
    expect(syncMatchRecord(db, game, e).retracted).toBeUndefined();
    expect(recordEarlyEnd(db, game, { kind: 'skip' }, e)).toBeUndefined();
  });

  it('lists history newest first and reads old rows without a result kind', () => {
    const g1 = adjustLife(game, 0, -1, e);
    recordEarlyEnd(db, g1, { kind: 'winner', seatIndex: 1 }, e);
    const g2 = adjustLife(createGame(e, { playerCount: 2 }), 0, -1, e);
    recordEarlyEnd(db, g2, { kind: 'draw' }, e);
    db.update(schema.recordedMatches).set({ resultKind: null }).run();
    const list = listMatches(db);
    expect(list.map((m) => m.sessionId)).toEqual([g2.sessionId, g1.sessionId]);
    expect(list.every((m) => m.resultKind === null)).toBe(true);
  });

  it('saves nothing at all when a write fails part way', () => {
    game = knockOut(game, 2, e);
    game = knockOut(game, 1, e);
    // Another record already holds the id the new record will get, so its insert fails.
    const clash = { ...e, newId: () => 'same-id' };
    recordEarlyEnd(
      db,
      adjustLife(createGame(clash, { playerCount: 2 }), 0, -1, clash),
      { kind: 'draw' },
      clash,
    );
    expect(() => syncMatchRecord(db, game, clash)).toThrow();
    expect(countMatches(db)).toBe(1);
    expect(getProfile(db, alice)?.career.matchesPlayed).toBe(0);
    expect(listCommanderStats(db, alice)).toEqual([]);
  });
});
