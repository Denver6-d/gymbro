import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  addMonths,
  DEFAULT_PROGRAM_COLOR,
  isIsoDate,
  normalizeProgramColor,
  PROGRAM_COLORS,
  programCycle,
  sortPrograms,
  validateProgramDetails,
} from '@/domain/program';

test('calendar dates: day/month arithmetic across month and year ends', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28'); // clamped
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29'); // leap year
  assert.equal(addMonths('2026-01-15', -1), '2025-12-15');
  assert.ok(isIsoDate('2026-02-28'));
  assert.ok(!isIsoDate('2026-02-30'));
  assert.ok(!isIsoDate('2026-2-3'));
});

const base = { name: 'PPL', description: '', color: '#1F6FEB', startDate: '2026-11-13', endDate: null };

test('program details validation', () => {
  const ok = validateProgramDetails({ ...base, name: '  Push   Pull  ' });
  assert.ok(ok.ok);
  assert.equal(ok.value.name, 'Push Pull');
  assert.equal(ok.value.description, null);
  assert.deepEqual(validateProgramDetails({ ...base, name: ' ' }).errors, ['nameRequired']);
  assert.deepEqual(validateProgramDetails({ ...base, endDate: '2026-11-12' }).errors, ['endBeforeStart']);
  assert.ok(validateProgramDetails({ ...base, endDate: '2026-11-13' }).ok); // same day is fine
  assert.equal(validateProgramDetails({ ...base, color: 'red' }).value.color, '#E01E26'); // unknown colour → default (brand red)
  assert.equal(validateProgramDetails(base).value.color, '#1F6FEB'); // existing blue programs keep their colour
});

test('program colours: brand red is the default; the old red maps to it', () => {
  assert.equal(DEFAULT_PROGRAM_COLOR, '#E01E26');
  assert.equal(PROGRAM_COLORS[0], '#E01E26');
  assert.equal(normalizeProgramColor('#C62828'), '#E01E26'); // red from the earlier palette
  assert.equal(normalizeProgramColor('#c62828'), '#E01E26');
  assert.equal(normalizeProgramColor('#2E7D32'), '#2E7D32');
  assert.equal(normalizeProgramColor('#1f6feb'), '#1F6FEB'); // case-insensitive: blue stays blue
  assert.equal(normalizeProgramColor('#123456'), '#123456'); // unknown but valid colour is kept, never recoloured
  assert.equal(normalizeProgramColor('red'), '#E01E26'); // not a colour → default
});

test('program date status is informational: not started / ended / within', async () => {
  const { programDateStatus } = await import('@/domain/program');
  const p = { startDate: '2026-11-10', endDate: '2026-12-31' };
  assert.equal(programDateStatus(p, '2026-11-09'), 'notStarted');
  assert.equal(programDateStatus(p, '2026-11-10'), null);
  assert.equal(programDateStatus(p, '2026-12-31'), null); // last day still inside
  assert.equal(programDateStatus(p, '2027-01-01'), 'ended');
  assert.equal(programDateStatus({ startDate: null, endDate: null }, '2026-01-01'), null);
});

test('program cycle is derived from days; sorting puts current first and archived last', () => {
  const day = (isRest) => ({ isRest });
  assert.deepEqual(programCycle({ days: [day(false), day(false), day(true)] }), { cycleDays: 3, trainingDays: 2, restDays: 1 });
  const p = (name, status, isCurrent) => ({ name, status, isCurrent });
  const sorted = sortPrograms([p('Z', 'archived', false), p('B', 'active', false), p('C', 'active', true), p('A', 'active', false)]);
  assert.deepEqual(sorted.map((x) => x.name), ['C', 'A', 'B', 'Z']);
});
