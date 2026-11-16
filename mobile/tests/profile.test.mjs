import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ageFrom, EMPTY_PROFILE, sanitizeProfile, validateOnboarding, validateProfile } from '@/domain/profile';

const NOW = new Date(2026, 10, 14, 12).getTime();
const form = (patch = {}) => ({ name: '', birthYear: '', heightCm: '', bodyWeight: '', trainingSince: null, bio: '', ...patch });

test('everything is optional', () => {
  const r = validateProfile(form(), EMPTY_PROFILE, 'kg', NOW);
  assert.ok(r.ok);
  assert.deepEqual(r.value, EMPTY_PROFILE);
});

test('valid profile is normalised; weight stored in kg', () => {
  const r = validateProfile(
    form({ name: '  Ahmad   Ali ', birthYear: '١٩٩٥', heightCm: '178.4', bodyWeight: '176.4', trainingSince: '2020-01-15', bio: ' hi ' }),
    EMPTY_PROFILE, 'lb', NOW,
  );
  assert.ok(r.ok);
  assert.equal(r.value.name, 'Ahmad Ali');
  assert.equal(r.value.birthYear, 1995); // Arabic-Indic digits accepted
  assert.equal(r.value.heightCm, 178);
  assert.equal(Math.round(r.value.bodyWeightKg * 10) / 10, 80);
  assert.equal(r.value.bio, 'hi');
  assert.equal(ageFrom(1995, NOW), 31);
});

test('re-saving the displayed lb weight does not drift the stored kg', () => {
  const saved = { ...EMPTY_PROFILE, bodyWeightKg: 80 };
  const r = validateProfile(form({ bodyWeight: '176.37' }), saved, 'lb', NOW); // 80 kg shown as 176.37 lb
  assert.equal(r.value.bodyWeightKg, 80);
});

test('out-of-range values are rejected with clear errors', () => {
  const r = validateProfile(
    form({ birthYear: '2025', heightCm: '30', bodyWeight: '5', trainingSince: '2027-01-01', name: 'x'.repeat(41) }),
    EMPTY_PROFILE, 'kg', NOW,
  );
  assert.deepEqual(r.errors.sort(), ['birthYear', 'bodyWeight', 'height', 'nameTooLong', 'trainingSince']);
  assert.deepEqual(validateProfile(form({ birthYear: '1990.5' }), EMPTY_PROFILE, 'kg', NOW).errors, ['birthYear']);
  assert.deepEqual(validateProfile(form({ heightCm: 'abc' }), EMPTY_PROFILE, 'kg', NOW).errors, ['height']);
});

test('photo: only an app-made file name is stored; old full URIs are converted', () => {
  const name = 'avatar-3f2a9c1e-1b2c-4d5e-8f90-123456789abc.jpg';
  assert.equal(sanitizeProfile({ photoFile: name }).photoFile, name);
  assert.equal(sanitizeProfile({ photoUri: `file:///data/user/0/x/files/avatars/${name}` }).photoFile, name);
  assert.equal(sanitizeProfile({ photoFile: '../../etc/passwd' }).photoFile, null);
  assert.equal(sanitizeProfile({ photoFile: 'avatar-x.gif' }).photoFile, null);
});

// ── Onboarding (mandatory) profile ───────────────────────────────────────────

const ob = (patch = {}) => ({
  name: 'Ahmad', sex: 'male', age: '31', heightCm: '178', bodyWeight: '80', goal: null, activity: null, ...patch,
});

test('onboarding: all required fields missing → one clear error each', () => {
  const r = validateOnboarding(
    { name: '  ', sex: null, age: '', heightCm: '', bodyWeight: '', goal: null, activity: null },
    EMPTY_PROFILE, 'kg', NOW,
  );
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors.sort(), ['ageRequired', 'heightRequired', 'nameRequired', 'sexRequired', 'weightRequired']);
});

test('onboarding: out-of-range and malformed values', () => {
  const r = validateOnboarding(ob({ name: 'x'.repeat(41), age: '3', heightCm: '300', bodyWeight: '5' }), EMPTY_PROFILE, 'kg', NOW);
  assert.deepEqual(r.errors.sort(), ['age', 'bodyWeight', 'height', 'nameTooLong']);
  assert.deepEqual(validateOnboarding(ob({ age: '30.5' }), EMPTY_PROFILE, 'kg', NOW).errors, ['age']);
  assert.deepEqual(validateOnboarding(ob({ age: 'abc' }), EMPTY_PROFILE, 'kg', NOW).errors, ['age']);
  assert.deepEqual(validateOnboarding(ob({ heightCm: '1,8,0' }), EMPTY_PROFILE, 'kg', NOW).errors, ['height']);
  assert.deepEqual(validateOnboarding(ob({ sex: 'other' }), EMPTY_PROFILE, 'kg', NOW).errors, ['sexRequired']);
});

test('onboarding: valid form → completed profile (age → birth year, weight in kg, optional prefs)', () => {
  const r = validateOnboarding(
    ob({ name: '  Ahmad   Ali ', age: '٣١', heightCm: '178.4', bodyWeight: '176.4', goal: 'bulk', activity: 'moderate' }),
    EMPTY_PROFILE, 'lb', NOW,
  );
  assert.ok(r.ok);
  assert.equal(r.profile.name, 'Ahmad Ali');
  assert.equal(r.profile.birthYear, 1995);
  assert.equal(r.profile.heightCm, 178);
  assert.equal(Math.round(r.profile.bodyWeightKg * 10) / 10, 80);
  assert.equal(r.profile.completedAt, NOW);
  assert.deepEqual(r.nutrition, { goal: 'bulk', activity: 'moderate' });
  // optional fields may stay empty; invalid ones are dropped
  const r2 = validateOnboarding(ob({ goal: 'huge', activity: null }), EMPTY_PROFILE, 'kg', NOW);
  assert.deepEqual(r2.nutrition, { goal: null, activity: null });
});

test('onboarding keeps an existing user data it does not ask for, and their exact birth year', () => {
  const saved = {
    ...EMPTY_PROFILE, name: 'Old', birthYear: 1990, bodyWeightKg: 80, bio: 'notes', trainingSince: '2019-05-01',
    photoFile: 'avatar-x1.jpg',
  };
  const r = validateOnboarding(ob({ age: String(ageFrom(1990, NOW)), bodyWeight: '176.37' }), saved, 'lb', NOW);
  assert.ok(r.ok);
  assert.equal(r.profile.birthYear, 1990);
  assert.equal(r.profile.bodyWeightKg, 80); // no lb round-trip drift
  assert.equal(r.profile.bio, 'notes');
  assert.equal(r.profile.trainingSince, '2019-05-01');
  assert.equal(r.profile.photoFile, 'avatar-x1.jpg');
});

test('after onboarding, the profile screen cannot clear the required fields', () => {
  const saved = { ...EMPTY_PROFILE, completedAt: 123 };
  assert.deepEqual(validateProfile(form(), saved, 'kg', NOW).errors.sort(), [
    'birthYearRequired', 'heightRequired', 'nameRequired', 'sexRequired', 'weightRequired',
  ]);
  const ok = validateProfile(form({ name: 'A', sex: 'female', birthYear: '1995', heightCm: '165', bodyWeight: '60' }), saved, 'kg', NOW);
  assert.ok(ok.ok);
});

test('editing the profile later never resets onboarding completion', () => {
  const saved = { ...EMPTY_PROFILE, completedAt: 123 };
  const full = form({ name: 'A', sex: 'male', birthYear: '1990', heightCm: '180', bodyWeight: '80' });
  assert.equal(validateProfile(full, saved, 'kg', NOW).value.completedAt, 123);
  assert.equal(sanitizeProfile({ completedAt: 123 }).completedAt, 123);
  assert.equal(sanitizeProfile({ completedAt: -1 }).completedAt, null);
  assert.equal(sanitizeProfile({ completedAt: '5' }).completedAt, null);
});

test('stored profile is read tolerantly', () => {
  assert.deepEqual(sanitizeProfile(null), EMPTY_PROFILE);
  assert.deepEqual(sanitizeProfile({ name: 5, heightCm: 999, bodyWeightKg: 80, trainingSince: 'nope' }), { ...EMPTY_PROFILE, bodyWeightKg: 80 });
});
