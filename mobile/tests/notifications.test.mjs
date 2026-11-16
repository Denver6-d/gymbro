import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  comebackAt,
  DEFAULT_NOTIFICATION_PREFS,
  expoWeekday,
  formatClock,
  goalJustReached,
  sanitizeNotificationPrefs,
} from '@/domain/notifications';

test('prefs are read tolerantly; reminders off by default', () => {
  assert.deepEqual(sanitizeNotificationPrefs(undefined), DEFAULT_NOTIFICATION_PREFS);
  const p = sanitizeNotificationPrefs({
    restTimer: false, weeklyGoal: 99, reminder: { enabled: true, days: [6, 1, 1, 9, 'x'], hour: 25, minute: 30 },
    comeback: { enabled: true, afterDays: 1 },
  });
  assert.equal(p.restTimer, false);
  assert.equal(p.records, true);
  assert.equal(p.weeklyGoal, null);
  assert.deepEqual(p.reminder, { enabled: true, days: [1, 6], hour: 18, minute: 30 });
  assert.deepEqual(p.comeback, { enabled: true, afterDays: 4 });
  // a reminder without days cannot be on
  assert.equal(sanitizeNotificationPrefs({ reminder: { enabled: true, days: [] } }).reminder.enabled, false);
});

test('come-back reminder: N calendar days after the last workout at 18:00, never in the past', () => {
  const last = new Date(2026, 10, 10, 7, 30).getTime();
  const now = new Date(2026, 10, 11, 12).getTime();
  assert.equal(comebackAt(last, 4, now), new Date(2026, 10, 14, 18, 0).getTime());
  assert.equal(comebackAt(last, 4, new Date(2026, 10, 14, 19).getTime()), null); // already passed
  assert.equal(comebackAt(null, 4, now), null);
  // month boundary
  assert.equal(comebackAt(new Date(2026, 10, 29, 20).getTime(), 3, now), new Date(2026, 11, 2, 18).getTime());
});

test('goal is celebrated only by the workout that reaches it', () => {
  assert.equal(goalJustReached(3, 3), true);
  assert.equal(goalJustReached(4, 3), false);
  assert.equal(goalJustReached(2, 3), false);
  assert.equal(goalJustReached(3, null), false);
});

test('weekday mapping and clock', () => {
  assert.equal(expoWeekday(0), 1); // Sunday
  assert.equal(expoWeekday(6), 7); // Saturday
  assert.equal(formatClock(7, 5), '07:05');
});
