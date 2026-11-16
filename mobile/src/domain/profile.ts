/**
 * Personal profile (SPEC §12.1). Every field is optional. Stored values are canonical:
 * body weight in kg, height in cm, birth YEAR (not age, which would go stale), training
 * start as a local "YYYY-MM-DD" date.
 */
import type { WeightUnit } from '@/data/types';
import { ACTIVITY_LEVELS, isSex, NUTRITION_GOALS, type ActivityLevel, type NutritionGoal, type Sex } from './nutrition';
import { isIsoDate } from './program';
import { parseNumber, typedWeightToKg } from './sets';

export type Profile = {
  name: string | null;
  birthYear: number | null;
  heightCm: number | null;
  bodyWeightKg: number | null;
  trainingSince: string | null;
  bio: string | null;
  /**
   * File NAME of the profile photo inside the app's avatars folder. Only the name is stored:
   * the folder's absolute path can change (e.g. on iOS after an app update).
   */
  photoFile: string | null;
  /** Used by the nutrition estimate (Mifflin-St Jeor needs it); required by onboarding. */
  sex: Sex | null;
  /**
   * When the mandatory onboarding profile was saved (Unix ms), or null if it never was.
   * Existing users get null after the v17 migration, so they see profile creation once.
   */
  completedAt: number | null;
};

export const EMPTY_PROFILE: Profile = {
  name: null,
  birthYear: null,
  heightCm: null,
  bodyWeightKg: null,
  trainingSince: null,
  bio: null,
  photoFile: null,
  sex: null,
  completedAt: null,
};

export const isProfileComplete = (p: Profile) => p.completedAt !== null;

/** Names this app gives profile photos: avatar-<id>.jpg|png (nothing else is accepted). */
const PHOTO_NAME = /^avatar-[A-Za-z0-9-]+\.(jpg|png)$/;

export const PROFILE_LIMITS = {
  nameMax: 40,
  bioMax: 300,
  minAge: 5,
  maxAge: 110,
  heightCm: [80, 250] as const,
  bodyWeightKg: [20, 400] as const,
};

export type ProfileForm = {
  name: string;
  birthYear: string;
  heightCm: string;
  bodyWeight: string;
  trainingSince: string | null;
  bio: string;
  sex?: Sex | null;
};

export type ProfileError =
  | 'nameTooLong'
  | 'birthYear'
  | 'height'
  | 'bodyWeight'
  | 'trainingSince'
  | 'bioTooLong'
  // Only after onboarding: these fields were required there and can't be cleared later.
  | 'nameRequired'
  | 'sexRequired'
  | 'birthYearRequired'
  | 'heightRequired'
  | 'weightRequired';

const clean = (s: string) => s.trim().replace(/\s+/g, ' ');

/** Age in whole years for a birth year (approximate: the birthday itself is not stored). */
export const ageFrom = (birthYear: number, now: number) => new Date(now).getFullYear() - birthYear;

/** Validate the form (texts as typed, weight in the display unit) into a stored profile. */
export function validateProfile(
  form: ProfileForm,
  saved: Profile,
  unit: WeightUnit,
  now: number,
): { ok: true; value: Profile } | { ok: false; errors: ProfileError[] } {
  const errors: ProfileError[] = [];
  const year = new Date(now).getFullYear();

  const name = clean(form.name);
  if (name.length > PROFILE_LIMITS.nameMax) errors.push('nameTooLong');

  const by = parseNumber(form.birthYear);
  const birthOk =
    by === null || (Number.isInteger(by) && by >= year - PROFILE_LIMITS.maxAge && by <= year - PROFILE_LIMITS.minAge);
  if (!birthOk) errors.push('birthYear');

  const h = parseNumber(form.heightCm);
  if (h !== null && !(h >= PROFILE_LIMITS.heightCm[0] && h <= PROFILE_LIMITS.heightCm[1])) errors.push('height');

  // Same no-drift rule as sets: re-typing the displayed value keeps the stored kg exactly.
  const w = typedWeightToKg(form.bodyWeight, saved.bodyWeightKg, unit);
  if (w !== null && !(w >= PROFILE_LIMITS.bodyWeightKg[0] && w <= PROFILE_LIMITS.bodyWeightKg[1])) errors.push('bodyWeight');

  const today = new Date(now);
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (form.trainingSince !== null && (!isIsoDate(form.trainingSince) || form.trainingSince > todayIso)) {
    errors.push('trainingSince');
  }

  const bio = form.bio.trim();
  if (bio.length > PROFILE_LIMITS.bioMax) errors.push('bioTooLong');

  if (saved.completedAt !== null) {
    if (!name) errors.push('nameRequired');
    if (!isSex(form.sex)) errors.push('sexRequired');
    if (by === null) errors.push('birthYearRequired');
    if (h === null) errors.push('heightRequired');
    if (w === null) errors.push('weightRequired');
  }

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name: name || null,
      birthYear: by,
      heightCm: h === null ? null : Math.round(h),
      bodyWeightKg: w,
      trainingSince: form.trainingSince,
      bio: bio || null,
      photoFile: saved.photoFile, // changed separately (picked and saved immediately)
      sex: isSex(form.sex) ? form.sex : null,
      completedAt: saved.completedAt,
    },
  };
}

/** The mandatory first-launch form: name, sex, age, height, weight required; goal/activity optional. */
export type OnboardingForm = {
  name: string;
  sex: Sex | null;
  /** Whole years, as typed. */
  age: string;
  heightCm: string;
  /** In `unit`, as typed. */
  bodyWeight: string;
  goal: NutritionGoal | null;
  activity: ActivityLevel | null;
};

export type OnboardingError =
  | 'nameRequired'
  | 'nameTooLong'
  | 'sexRequired'
  | 'ageRequired'
  | 'age'
  | 'heightRequired'
  | 'height'
  | 'weightRequired'
  | 'bodyWeight';

export type OnboardingResult =
  | { ok: true; profile: Profile; nutrition: { goal: NutritionGoal | null; activity: ActivityLevel | null } }
  | { ok: false; errors: OnboardingError[] };

/**
 * Validate the onboarding form into a completed profile. Fields the form does not ask for
 * (photo, bio, training start) are kept from `saved`, so an existing user's data survives.
 * Age is stored as a birth year (age would go stale); re-typing the age shown for the saved
 * birth year keeps that year exactly.
 */
export function validateOnboarding(form: OnboardingForm, saved: Profile, unit: WeightUnit, now: number): OnboardingResult {
  const errors: OnboardingError[] = [];
  const year = new Date(now).getFullYear();

  const name = clean(form.name);
  if (!name) errors.push('nameRequired');
  else if (name.length > PROFILE_LIMITS.nameMax) errors.push('nameTooLong');

  if (!isSex(form.sex)) errors.push('sexRequired');

  const age = parseNumber(form.age);
  if (age === null) errors.push('ageRequired');
  else if (!(Number.isInteger(age) && age >= PROFILE_LIMITS.minAge && age <= PROFILE_LIMITS.maxAge)) errors.push('age');

  const h = parseNumber(form.heightCm);
  if (h === null) errors.push('heightRequired');
  else if (!(h >= PROFILE_LIMITS.heightCm[0] && h <= PROFILE_LIMITS.heightCm[1])) errors.push('height');

  const w = typedWeightToKg(form.bodyWeight, saved.bodyWeightKg, unit);
  if (w === null) errors.push('weightRequired');
  else if (!(w >= PROFILE_LIMITS.bodyWeightKg[0] && w <= PROFILE_LIMITS.bodyWeightKg[1])) errors.push('bodyWeight');

  if (errors.length) return { ok: false, errors };
  const birthYear = saved.birthYear !== null && ageFrom(saved.birthYear, now) === age ? saved.birthYear : year - (age as number);
  return {
    ok: true,
    profile: {
      ...saved,
      name,
      sex: form.sex,
      birthYear,
      heightCm: Math.round(h as number),
      bodyWeightKg: w,
      completedAt: now,
    },
    nutrition: {
      goal: NUTRITION_GOALS.includes(form.goal as NutritionGoal) ? form.goal : null,
      activity: ACTIVITY_LEVELS.includes(form.activity as ActivityLevel) ? form.activity : null,
    },
  };
}

/** Tolerant reader for stored JSON: anything invalid becomes null (never crashes the app). */
export function sanitizeProfile(raw: unknown): Profile {
  if (!raw || typeof raw !== 'object') return EMPTY_PROFILE;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
  const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
  return {
    name: str(r.name, PROFILE_LIMITS.nameMax),
    birthYear: num(r.birthYear, 1900, 2200),
    heightCm: num(r.heightCm, PROFILE_LIMITS.heightCm[0], PROFILE_LIMITS.heightCm[1]),
    bodyWeightKg: num(r.bodyWeightKg, PROFILE_LIMITS.bodyWeightKg[0], PROFILE_LIMITS.bodyWeightKg[1]),
    trainingSince: typeof r.trainingSince === 'string' && isIsoDate(r.trainingSince) ? r.trainingSince : null,
    bio: str(r.bio, PROFILE_LIMITS.bioMax),
    photoFile: photoName(r.photoFile) ?? photoName(legacyName(r.photoUri)),
    sex: isSex(r.sex) ? r.sex : null,
    completedAt: typeof r.completedAt === 'number' && Number.isFinite(r.completedAt) && r.completedAt > 0 ? r.completedAt : null,
  };
}

const photoName = (v: unknown) => (typeof v === 'string' && PHOTO_NAME.test(v) ? v : null);
/** Earlier builds stored the full file URI; keep only its file name. */
const legacyName = (v: unknown) => (typeof v === 'string' ? v.split('/').pop() : null);
