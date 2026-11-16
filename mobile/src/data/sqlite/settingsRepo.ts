import { getDb, type Db } from '@/db/client';
import { PROFILE_COLUMNS, profileToValues, rowToProfile, SELECT_LOCAL_PROFILE, type ProfileRow } from '@/db/profileRow';
import { newId, nowMs } from '../ids';
import { sanitizeNotificationPrefs } from '@/domain/notifications';
import { sanitizeNutritionPrefs } from '@/domain/nutrition';
import { sanitizeOnboardingPrefs } from '@/domain/onboarding';
import { EMPTY_PROFILE, type Profile } from '@/domain/profile';
import type { SettingsRepository } from '../repositories';
import { DEFAULT_SETTINGS, REST_MAX_SECONDS, REST_MIN_SECONDS, type Settings } from '../types';

type Row = { key: string; value: string };

/** Parse a stored JSON value, falling back to the default if it is missing or invalid. */
function sanitize(raw: Partial<Record<keyof Settings, unknown>>, profile: Profile): Settings {
  const s = { ...DEFAULT_SETTINGS };
  if (raw.language === 'en' || raw.language === 'ar' || raw.language === null) s.language = raw.language;
  if (raw.weightUnit === 'kg' || raw.weightUnit === 'lb') s.weightUnit = raw.weightUnit;
  if (
    typeof raw.defaultRestSeconds === 'number' &&
    Number.isInteger(raw.defaultRestSeconds) &&
    raw.defaultRestSeconds >= REST_MIN_SECONDS &&
    raw.defaultRestSeconds <= REST_MAX_SECONDS
  ) {
    s.defaultRestSeconds = raw.defaultRestSeconds;
  }
  if (typeof raw.autoStartRest === 'boolean') s.autoStartRest = raw.autoStartRest;
  if (raw.theme === 'system' || raw.theme === 'light' || raw.theme === 'dark') s.theme = raw.theme;
  s.profile = profile;
  s.notifications = sanitizeNotificationPrefs(raw.notifications);
  s.nutrition = sanitizeNutritionPrefs(raw.nutrition);
  s.onboarding = sanitizeOnboardingPrefs(raw.onboarding);
  return s;
}

/** The profile lives in its own table since v17 (see migrations.ts); none yet = empty profile. */
async function readProfile(db: Db): Promise<Profile> {
  const row = await db.getFirstAsync<ProfileRow & { id: string }>(SELECT_LOCAL_PROFILE);
  return row ? rowToProfile(row) : EMPTY_PROFILE;
}

async function writeProfile(db: Db, p: Profile): Promise<void> {
  const t = nowMs();
  // One transaction: two quick saves (form + photo) can never create two rows.
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ id: string }>(SELECT_LOCAL_PROFILE);
    if (row) {
      await db.runAsync(
        `UPDATE profiles SET ${PROFILE_COLUMNS.map((c) => `${c} = ?`).join(', ')}, updated_at = ? WHERE id = ?`,
        ...profileToValues(p),
        t,
        row.id,
      );
    } else {
      // After "delete all data" (or if the row was lost): start a fresh local profile.
      await db.runAsync(
        `INSERT INTO profiles (id, ${PROFILE_COLUMNS.join(', ')}, created_at, updated_at)
         VALUES (?, ${PROFILE_COLUMNS.map(() => '?').join(', ')}, ?, ?)`,
        newId(),
        ...profileToValues(p),
        t,
        t,
      );
    }
  });
}

export const sqliteSettingsRepo: SettingsRepository = {
  async getAll() {
    const db = await getDb();
    const rows = await db.getAllAsync<Row>('SELECT key, value FROM settings WHERE deleted_at IS NULL');
    const raw: Record<string, unknown> = {};
    for (const r of rows) {
      try {
        raw[r.key] = JSON.parse(r.value);
      } catch {
        // Corrupt value: ignore, default applies.
      }
    }
    return sanitize(raw, await readProfile(db));
  },

  async set(key, value) {
    const db = await getDb();
    if (key === 'profile') return writeProfile(db, value as Profile);
    const t = nowMs();
    // Upsert by unique key: repeating the same save never creates a duplicate row.
    await db.runAsync(
      `INSERT INTO settings (id, key, value, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, deleted_at = NULL`,
      newId(),
      key,
      JSON.stringify(value),
      t,
      t,
    );
  },
};
