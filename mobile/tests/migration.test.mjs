/**
 * Runs the REAL migrations on a real SQLite database (Node's built-in node:sqlite, nothing
 * installed) through a tiny adapter with the expo-sqlite methods the migrations use.
 * Focus: v17 (profile table) must keep every existing user's data.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS, SCHEMA_VERSION } from '@/db/migrations';
import { profileToValues, rowToProfile, SELECT_LOCAL_PROFILE } from '@/db/profileRow';
import { EMPTY_PROFILE } from '@/domain/profile';

/** expo-sqlite-like async API over node:sqlite (only what migrations need). */
function adapt(raw) {
  return {
    execAsync: async (sql) => raw.exec(sql),
    runAsync: async (sql, ...p) => raw.prepare(sql).run(...p),
    getFirstAsync: async (sql, ...p) => raw.prepare(sql).get(...p) ?? null,
    getAllAsync: async (sql, ...p) => raw.prepare(sql).all(...p),
    prepareAsync: async (sql) => {
      const st = raw.prepare(sql);
      return {
        executeAsync: async (...p) => {
          const rows = st.columns().length > 0 ? st.all(...p) : (st.run(...p), []);
          return { getAllAsync: async () => rows, getFirstAsync: async () => rows[0] ?? null };
        },
        finalizeAsync: async () => {},
      };
    },
  };
}

/** Apply migrations [from, to) exactly like db/client.ts (one transaction each). */
async function migrate(raw, from, to) {
  const db = adapt(raw);
  for (let v = from; v < to; v++) {
    raw.exec('BEGIN');
    try {
      const m = MIGRATIONS[v];
      if (typeof m === 'string') await db.execAsync(m);
      else await m(db);
      raw.exec(`PRAGMA user_version = ${v + 1}`);
      raw.exec('COMMIT');
    } catch (e) {
      raw.exec('ROLLBACK');
      throw e;
    }
  }
}

const T = 1_700_000_000_000;
const setting = (raw, key, value) =>
  raw.prepare('INSERT INTO settings (id, key, value, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(`s-${key}`, key, value, T, T);

test('fresh install: all migrations run; one empty, not-completed local profile', async () => {
  const raw = new DatabaseSync(':memory:');
  await migrate(raw, 0, SCHEMA_VERSION);
  assert.equal(raw.prepare('PRAGMA user_version').get().user_version, 17);
  const rows = raw.prepare('SELECT * FROM profiles').all();
  assert.equal(rows.length, 1);
  assert.match(rows[0].id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(rows[0].account_id, null); // local-only until accounts exist
  assert.equal(rows[0].completed_at, null);
  assert.deepEqual(rowToProfile(raw.prepare(SELECT_LOCAL_PROFILE).get()), EMPTY_PROFILE);
});

test('existing user (v16): profile copied, nothing lost, profile form shown once', async () => {
  const raw = new DatabaseSync(':memory:');
  await migrate(raw, 0, 16);
  const old = {
    name: 'Ahmad', birthYear: 1995, heightCm: 178, bodyWeightKg: 80, trainingSince: '2020-01-15',
    bio: 'hi', photoFile: 'avatar-3f2a9c1e-1b2c-4d5e-8f90-123456789abc.jpg', sex: 'male',
  };
  setting(raw, 'profile', JSON.stringify(old));
  setting(raw, 'weightUnit', '"lb"');
  setting(raw, 'nutrition', '{"goal":"cut","activity":"light"}');
  raw.prepare(`INSERT INTO workouts (id, name, status, started_at, ended_at, created_at, updated_at)
               VALUES ('w1', 'Push', 'completed', ?, ?, ?, ?)`).run(T, T + 3_600_000, T, T);
  const exercisesBefore = raw.prepare('SELECT COUNT(*) AS n FROM exercises').get().n;

  await migrate(raw, 16, 17);

  const p = rowToProfile(raw.prepare(SELECT_LOCAL_PROFILE).get());
  assert.deepEqual(p, { ...old, completedAt: null }); // all data kept; onboarding still due once
  // Old JSON is soft-deleted, not erased.
  const legacy = raw.prepare("SELECT value, deleted_at FROM settings WHERE key = 'profile'").get();
  assert.deepEqual(JSON.parse(legacy.value), old);
  assert.ok(legacy.deleted_at > 0);
  // Everything else untouched.
  assert.equal(raw.prepare("SELECT value FROM settings WHERE key = 'weightUnit' AND deleted_at IS NULL").get().value, '"lb"');
  assert.equal(raw.prepare("SELECT value FROM settings WHERE key = 'nutrition' AND deleted_at IS NULL").get().value, '{"goal":"cut","activity":"light"}');
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM workouts').get().n, 1);
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM exercises').get().n, exercisesBefore);
});

test('existing user with a corrupt or partly invalid profile: migration never fails', async () => {
  const raw = new DatabaseSync(':memory:');
  await migrate(raw, 0, 16);
  setting(raw, 'profile', '{not json');
  await migrate(raw, 16, 17);
  assert.deepEqual(rowToProfile(raw.prepare(SELECT_LOCAL_PROFILE).get()), EMPTY_PROFILE);

  const raw2 = new DatabaseSync(':memory:');
  await migrate(raw2, 0, 16);
  setting(raw2, 'profile', JSON.stringify({ name: 'Sara', heightCm: 999, sex: 'x', bodyWeightKg: 61.5 }));
  await migrate(raw2, 16, 17);
  assert.deepEqual(rowToProfile(raw2.prepare(SELECT_LOCAL_PROFILE).get()), {
    ...EMPTY_PROFILE, name: 'Sara', bodyWeightKg: 61.5,
  });
});

test('profile row round-trip and the table constraints', async () => {
  const raw = new DatabaseSync(':memory:');
  await migrate(raw, 0, SCHEMA_VERSION);
  const p = { ...EMPTY_PROFILE, name: 'Lina', sex: 'female', birthYear: 2000, heightCm: 165, bodyWeightKg: 58.2, completedAt: T };
  raw.prepare(`UPDATE profiles SET name = ?, sex = ?, birth_year = ?, height_cm = ?, body_weight_kg = ?, training_since = ?,
               bio = ?, photo_file = ?, completed_at = ?`).run(...profileToValues(p));
  assert.deepEqual(rowToProfile(raw.prepare(SELECT_LOCAL_PROFILE).get()), p);
  assert.throws(() => raw.prepare("UPDATE profiles SET sex = 'other'").run(), /CHECK/);
  // One profile per cloud account (once accounts exist).
  raw.prepare("UPDATE profiles SET account_id = 'acc-1'").run();
  assert.throws(
    () => raw.prepare("INSERT INTO profiles (id, account_id, created_at, updated_at) VALUES ('p2', 'acc-1', 1, 1)").run(),
    /UNIQUE/,
  );
});
