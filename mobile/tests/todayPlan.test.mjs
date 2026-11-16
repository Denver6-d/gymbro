import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarDaysBetween, suggestToday } from '@/domain/todayPlan';

const d = (id, isRest = false) => ({ id, isRest, name: id });
// Push, Pull, Legs, Rest
const days = [d('push'), d('pull'), d('legs'), d('rest', true)];
const at = (y, m, day, h = 18) => new Date(y, m - 1, day, h).getTime();

test('no history → first training day', () => {
  assert.equal(suggestToday(days, null, at(2026, 11, 14)).day.id, 'push');
  assert.equal(suggestToday([d('r', true), d('a')], null, 0).day.id, 'a');
});

test('continues the cycle from the last completed day', () => {
  const r = suggestToday(days, { dayId: 'push', startedAt: at(2026, 11, 12) }, at(2026, 11, 14));
  assert.deepEqual([r.status, r.day.id], ['train', 'pull']);
});

test('trained today → done today, next day shown', () => {
  const r = suggestToday(days, { dayId: 'pull', startedAt: at(2026, 11, 14, 7) }, at(2026, 11, 14, 20));
  assert.deepEqual([r.status, r.lastDay.id, r.day.id], ['doneToday', 'pull', 'legs']);
});

test('rest days are used up by calendar days', () => {
  const last = { dayId: 'legs', startedAt: at(2026, 11, 13, 23) };
  const tomorrow = suggestToday(days, last, at(2026, 11, 14, 6));
  assert.deepEqual([tomorrow.status, tomorrow.restDay.id, tomorrow.day.id], ['rest', 'rest', 'push']);
  const later = suggestToday(days, last, at(2026, 11, 16));
  assert.deepEqual([later.status, later.day.id], ['train', 'push']); // wraps around the cycle
});

test('deleted last day or only rest days', () => {
  assert.equal(suggestToday(days, { dayId: 'gone', startedAt: 0 }, at(2026, 11, 14)).day.id, 'push');
  assert.equal(suggestToday([d('r', true)], null, 0).status, 'noTraining');
  assert.equal(suggestToday([], null, 0).status, 'noTraining');
});

test('calendar days ignore clock time', () => {
  assert.equal(calendarDaysBetween(at(2026, 11, 13, 23), at(2026, 11, 14, 1)), 1);
  assert.equal(calendarDaysBetween(at(2026, 11, 14, 1), at(2026, 11, 14, 23)), 0);
  assert.equal(calendarDaysBetween(at(2026, 3, 28), at(2026, 3, 30)), 2);
});
