import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMEBACK_DAYS,
  DEFAULT_ONBOARDING_PREFS,
  GREETING_VARIANTS,
  greetingInputFrom,
  greetingState,
  greetingVariant,
  launchStage,
  sanitizeOnboardingPrefs,
  shouldGreet,
  STREAK_MIN_WORKOUTS,
} from '@/domain/onboarding';
import { todayIso } from '@/domain/program';
import { suggestToday } from '@/domain/todayPlan';
import en from '@/i18n/en';
import ar from '@/i18n/ar';

const prefs = (patch = {}) => ({ ...DEFAULT_ONBOARDING_PREFS, ...patch });

// ── First-run logic ──────────────────────────────────────────────────────────

test('first launch: welcome + profile until the profile is completed', () => {
  assert.equal(launchStage({ profileComplete: false, prefs: prefs(), today: '2026-11-15' }), 'welcome');
  // even if the tour was somehow done or greeted today: the profile is mandatory
  assert.equal(
    launchStage({ profileComplete: false, prefs: prefs({ tourDone: true, lastGreetingDate: '2026-11-15' }), today: '2026-11-15' }),
    'welcome',
  );
});

test('profile done, tour not finished → tour (resumes after the app was closed mid-tour)', () => {
  assert.equal(launchStage({ profileComplete: true, prefs: prefs(), today: '2026-11-15' }), 'tour');
});

test('tour shown once: after finish/skip only the daily screen remains', () => {
  const p = prefs({ tourDone: true, lastGreetingDate: '2026-11-15' });
  assert.equal(launchStage({ profileComplete: true, prefs: p, today: '2026-11-15' }), 'none');
  assert.equal(launchStage({ profileComplete: true, prefs: p, today: '2026-11-16' }), 'greeting');
});

test('stored onboarding prefs are read tolerantly', () => {
  assert.deepEqual(sanitizeOnboardingPrefs(undefined), DEFAULT_ONBOARDING_PREFS);
  assert.deepEqual(sanitizeOnboardingPrefs('x'), DEFAULT_ONBOARDING_PREFS);
  assert.deepEqual(sanitizeOnboardingPrefs({ tourDone: 'yes', lastGreetingDate: '2026-02-30' }), DEFAULT_ONBOARDING_PREFS);
  assert.deepEqual(sanitizeOnboardingPrefs({ tourDone: true, lastGreetingDate: '2026-11-15' }), {
    tourDone: true,
    lastGreetingDate: '2026-11-15',
  });
});

// ── Daily greeting: date change ──────────────────────────────────────────────

test('daily screen: once per local calendar day', () => {
  const morning = new Date(2026, 10, 15, 7, 0).getTime();
  const lateNight = new Date(2026, 10, 15, 23, 59).getTime();
  const afterMidnight = new Date(2026, 10, 16, 0, 1).getTime();
  const greeted = prefs({ tourDone: true, lastGreetingDate: todayIso(morning) });
  assert.equal(shouldGreet(greeted, todayIso(lateNight)), false); // same day, any hour
  assert.equal(shouldGreet(greeted, todayIso(afterMidnight)), true); // new day just after midnight
  assert.equal(shouldGreet(prefs(), todayIso(morning)), true); // never greeted
  // month / year boundaries
  assert.equal(shouldGreet(prefs({ lastGreetingDate: '2026-11-30' }), '2026-12-01'), true);
  assert.equal(shouldGreet(prefs({ lastGreetingDate: '2026-12-31' }), '2027-01-01'), true);
  // clock moved back a day: still a different day → greet (never stuck)
  assert.equal(shouldGreet(prefs({ lastGreetingDate: '2026-11-16' }), '2026-11-15'), true);
});

test('local date is used (not UTC): 00:30 local is already the new day', () => {
  const t = new Date(2026, 10, 16, 0, 30).getTime();
  assert.equal(todayIso(t), '2026-11-16');
});

// ── Daily greeting: states ───────────────────────────────────────────────────

test('greeting state: first day, comeback, planned, streak', () => {
  const s = (daysSinceLast, plannedToday, recentWorkouts = 3) => greetingState({ daysSinceLast, plannedToday, recentWorkouts });
  assert.equal(s(null, true, 0), 'firstDay');
  assert.equal(s(COMEBACK_DAYS, true, 1), 'comeback'); // comeback beats plan
  assert.equal(s(30, false, 0), 'comeback');
  assert.equal(s(COMEBACK_DAYS - 1, true), 'planned');
  assert.equal(s(1, false), 'streak');
  assert.equal(s(0, false), 'streak'); // trained today already
});

test('praise needs evidence: one lone recent workout is not a streak', () => {
  const s = (recentWorkouts) => greetingState({ daysSinceLast: 2, plannedToday: false, recentWorkouts });
  assert.equal(s(1), 'comeback');
  assert.equal(s(STREAK_MIN_WORKOUTS), 'streak');
});

// ── End to end: workout start times (+ program) → state, one test per state ───

const at = (d, h = 12, m = 0) => new Date(2026, 10, d, h, m).getTime(); // November 2026, local time
const NOW15 = at(15, 9);
const stateFor = (starts, planned = false, now = NOW15) => greetingState(greetingInputFrom(starts, planned, now));
const day = (id, isRest = false) => ({ id, isRest, exercises: [] });

test('state "planned" (workout today): the program suggests a training day', () => {
  // A 2-day program (train, rest). Last program workout 2 days ago → today is a training day.
  const days = [day('a'), day('b', true)];
  const s = suggestToday(days, { dayId: 'a', startedAt: at(13) }, NOW15);
  assert.equal(s.status, 'train');
  assert.equal(stateFor([at(13), at(11)], s.status === 'train'), 'planned');
  // Rest day today → not "planned" (praise instead, there is enough training).
  const rest = suggestToday(days, { dayId: 'a', startedAt: at(14) }, NOW15);
  assert.equal(rest.status, 'rest');
  assert.equal(stateFor([at(14), at(12)], rest.status === 'train'), 'streak');
});

test('state "comeback" (missed several days): from COMEBACK_DAYS calendar days, plan or not', () => {
  assert.equal(stateFor([at(15 - COMEBACK_DAYS), at(5)], true), 'comeback');
  assert.equal(stateFor([at(1)], false), 'comeback');
  assert.equal(stateFor([at(15 - COMEBACK_DAYS + 1), at(10)], false), 'streak'); // one day short
});

test('state "streak": recent training with at least STREAK_MIN_WORKOUTS workouts in the window', () => {
  assert.equal(stateFor([at(14), at(12), at(10)]), 'streak');
  assert.equal(stateFor([at(15, 7)]), 'comeback'); // one lone workout (even today) is not a streak
  // only workouts inside the 14-day window count
  assert.equal(greetingInputFrom([at(14), at(1)], false, NOW15).recentWorkouts, 1);
});

test('state "firstDay": no completed workout yet (a program alone does not change that)', () => {
  assert.equal(stateFor([], false), 'firstDay');
  assert.equal(stateFor([], true), 'firstDay');
});

// ── Date change across midnight ──────────────────────────────────────────────

test('midnight: 23:59 → 00:00 starts a new greeting day', () => {
  const greeted = prefs({ tourDone: true, lastGreetingDate: todayIso(at(15, 23, 59)) });
  const stage = (t) => launchStage({ profileComplete: true, prefs: greeted, today: todayIso(t) });
  assert.equal(stage(at(15, 0, 0)), 'none');
  assert.equal(stage(at(15, 23, 59)), 'none');
  assert.equal(stage(new Date(2026, 10, 16, 0, 0, 0).getTime()), 'greeting');
  assert.equal(stage(new Date(2026, 10, 15, 23, 59, 59, 999).getTime()), 'none');
});

test('midnight: days since the last workout are calendar days, not 24-hour spans', () => {
  // Trained at 23:50, app opened at 00:10 → that was "yesterday" (1), only 20 minutes ago.
  assert.equal(greetingInputFrom([at(14, 23, 50)], false, at(15, 0, 10)).daysSinceLast, 1);
  // Trained at 00:05, opened at 23:55 the same day → still today (0).
  assert.equal(greetingInputFrom([at(15, 0, 5)], false, at(15, 23, 55)).daysSinceLast, 0);
  // Comeback flips exactly at midnight: 4 calendar days, even if fewer than 4×24 h.
  const last = at(11, 23, 0);
  assert.equal(stateFor([last, at(10)], false, at(15, 0, 30)), 'comeback'); // ~3 days 1.5 h, but 4 calendar days
  assert.equal(stateFor([last, at(10)], false, at(14, 23, 59)), 'streak'); // one minute earlier: 3 days
  // Across a month boundary
  assert.equal(greetingInputFrom([new Date(2026, 9, 31, 22).getTime()], false, at(1, 1)).daysSinceLast, 1);
  // A start "in the future" (clock moved back) counts as today, never negative
  assert.equal(greetingInputFrom([at(16)], false, NOW15).daysSinceLast, 0);
});

test('variants rotate daily, stay fixed within a day, and cover all variants', () => {
  const v = (d) => greetingVariant(d);
  assert.equal(v('2026-11-15'), v('2026-11-15'));
  const week = ['2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18'].map(v);
  assert.equal(new Set(week).size, GREETING_VARIANTS); // 4 consecutive days → 4 different lines
  for (let i = 1; i < week.length; i++) assert.equal(week[i], (week[i - 1] + 1) % GREETING_VARIANTS);
  // across a month boundary and a DST change it still steps by exactly one
  assert.equal(v('2026-12-01'), (v('2026-11-30') + 1) % GREETING_VARIANTS);
  assert.equal(v('2026-03-30'), (v('2026-03-29') + 1) % GREETING_VARIANTS);
  for (const d of ['1970-01-01', '2099-12-31']) assert.ok(v(d) >= 0 && v(d) < GREETING_VARIANTS);
});

test('every state has exactly 4 lines per language and gender, each using the name', () => {
  for (const lang of [en, ar]) {
    for (const sex of ['male', 'female']) {
      for (const state of ['planned', 'comeback', 'streak', 'firstDay']) {
        const lines = lang.greeting[sex][state];
        assert.equal(lines.length, GREETING_VARIANTS, `${sex}.${state}`);
        for (const l of lines) assert.match(l, /\{\{name\}\}/);
      }
    }
  }
  assert.equal(ar.greeting.male.planned[0], '{{name}}، جاهز اليوم كما اعتدتُ رؤيتك، صحيح؟');
  assert.equal(ar.greeting.start, 'هيا نبدأ');
  assert.equal(ar.onboarding.hello, 'مرحبا');
  assert.equal(ar.tour.skip, 'تخطي');
  assert.equal(ar.tour.next, 'التالي');
});
