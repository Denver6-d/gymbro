/**
 * The ONLY module (together with src/data/sqlite/*) allowed to touch expo-sqlite.
 * Screens and hooks must go through the repositories in src/data.
 */
import * as SQLite from 'expo-sqlite';
import { MIGRATIONS, SCHEMA_VERSION } from './migrations';

export type Db = SQLite.SQLiteDatabase;

const DB_NAME = 'gymbro.db';
let dbPromise: Promise<Db> | null = null;

async function migrate(db: Db): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version > SCHEMA_VERSION) {
    throw new Error(`Database schema v${version} is newer than this app (v${SCHEMA_VERSION}).`);
  }
  while (version < SCHEMA_VERSION) {
    const migration = MIGRATIONS[version];
    const next = version + 1;
    // Each migration and its version bump commit atomically.
    await db.withTransactionAsync(async () => {
      if (typeof migration === 'string') await db.execAsync(migration);
      else await migration(db);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}

/**
 * App-wide: transactions run one at a time. Several write queues exist (active workout,
 * history edits, programs, settings); without this, two of them could start a transaction at
 * the same moment ("cannot start a transaction within a transaction") or one could commit or
 * roll back the other's work. No transaction body opens another transaction (checked in the
 * repositories), so the queue cannot deadlock. Exclusive transactions were not used on
 * purpose: they make other writes fail with "database is locked" instead of waiting.
 */
function serializeTransactions(db: Db): void {
  const run = db.withTransactionAsync.bind(db);
  let chain: Promise<void> = Promise.resolve();
  db.withTransactionAsync = (task: () => Promise<void>) => {
    const result = chain.then(() => run(task));
    chain = result.catch(() => undefined);
    return result;
  };
}

async function open(): Promise<Db> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(db);
  serializeTransactions(db);
  return db;
}

/** Lazily opens and migrates the database once; retries after a failure. */
export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = open().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}
