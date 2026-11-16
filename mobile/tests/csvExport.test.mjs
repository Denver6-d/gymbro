import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, setsCsv, workoutsCsv } from '@/domain/csvExport';

let n = 0;
const set = (weightKg, reps, extra = {}) => ({ id: `s${++n}`, setType: 'working', weightKg, reps, isCompleted: true, ...extra });
const start = new Date(2026, 10, 14, 18, 5).getTime();
const w = {
  id: 'w1', name: 'Push, "heavy"', status: 'completed', startedAt: start, endedAt: start + 45 * 60_000,
  pausedAt: null, pausedTotalMs: 0, notes: '=SUM(A1)\nline2', programName: null, programDayName: null,
  exercises: [{
    id: 'we1', exerciseId: 'bench', nameEn: 'Bench Press', nameAr: 'ضغط بنش', primaryMuscle: 'chest', secondaryMuscles: [],
    sets: [set(40, 10, { setType: 'warmup' }), set(80, 8), set(85, null, { isCompleted: false })],
  }],
};

test('cells: quoting and formula protection', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('=1+1'), "'=1+1");
  assert.equal(csvCell('-5 notes'), "'-5 notes");
  assert.equal(csvCell(-5), '-5'); // real numbers are left alone
  assert.equal(csvCell(null), '');
});

test('sets CSV: BOM, one row per set, display unit, volume rules', () => {
  const csv = setsCsv([w], 'kg', 'ar');
  assert.ok(csv.startsWith('﻿'));
  const rows = csv.slice(1).trim().split('\r\n');
  assert.equal(rows.length, 4); // header + 3 sets
  assert.equal(rows[1], '2026-11-14,18:05,"Push, ""heavy""",,,ضغط بنش,Bench Press,chest,1,warmup,40,kg,10,yes,0');
  assert.ok(rows[2].endsWith(',2,working,80,kg,8,yes,640'));
  assert.ok(rows[3].endsWith(',3,working,85,kg,,no,0'));
  const lb = setsCsv([w], 'lb', 'en').slice(1).trim().split('\r\n');
  assert.ok(lb[2].includes(',Bench Press,ضغط بنش,') && lb[2].includes(',176.37,lb,8,yes,1411'));
});

test('workouts CSV: summary per workout; notes escaped and protected', () => {
  const rows = workoutsCsv([w], 'kg').slice(1).trim().split('\r\n');
  assert.equal(rows.length, 2);
  assert.equal(rows[1], `2026-11-14,18:05,18:50,"Push, ""heavy""",,,45,1,2,1,640,kg,"'=SUM(A1)\nline2"`);
});
