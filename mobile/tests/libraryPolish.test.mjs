/** UI polish phase 4 (library): sliding highlight placement, live filtering, wiring. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { highlightBox, SLIDE_MS } from '@/ui/slidingModel';
import { EMPTY_FILTER, filterExercises } from '@/domain/exerciseSearch';
import en from '@/i18n/en';
import ar from '@/i18n/ar';

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('highlight sits on the measured box of the selected chip (RTL rows give mirrored x, used as-is)', () => {
  // RTL row of 3 chips, 400 dp: first chip laid out on the RIGHT.
  const rtl = { chest: { x: 320, width: 80 }, back: { x: 230, width: 82 }, legs: { x: 150, width: 72 } };
  assert.deepEqual(highlightBox(rtl, 'chest'), { x: 320, width: 80 });
  assert.deepEqual(highlightBox(rtl, 'legs'), { x: 150, width: 72 });
  assert.equal(highlightBox(rtl, null), null); // nothing selected → fades out
  assert.equal(highlightBox(rtl, 'arms'), null); // not laid out yet → no wrong placement
  assert.equal(highlightBox({ a: { x: 0, width: 0 } }, 'a'), null); // zero width = not measured
  assert.ok(SLIDE_MS < 500);
});

const ex = (id, en, ar, primary, fav = false) => ({
  id, nameEn: en, nameAr: ar, primaryMuscle: primary, secondaryMuscles: [], equipment: 'barbell', movement: 'push',
  difficulty: 'beginner', isFavorite: fav, isCustom: false, descriptionEn: null, descriptionAr: null, notes: null,
});
const LIB = [
  ex('a', 'Bench Press', 'ضغط البنش', 'chest', true),
  ex('b', 'Incline Bench Press', 'ضغط البنش المائل', 'chest'),
  ex('c', 'Barbell Row', 'تجديف بالبار', 'back', true),
  ex('d', 'Squat', 'سكوات', 'quads'),
];
const ids = (list) => list.map((e) => e.id).sort();

test('live search narrows step by step (each keystroke is a new filtered list)', () => {
  const q = (query) => ids(filterExercises(LIB, { ...EMPTY_FILTER, query }, 'en'));
  assert.deepEqual(q(''), ['a', 'b', 'c', 'd']);
  assert.deepEqual(q('b'), ['a', 'b', 'c']); // Bench, Bench, Barbell
  assert.deepEqual(q('be'), ['a', 'b', 'c']); // "Barbell" contains "be" too
  assert.deepEqual(q('ben'), ['a', 'b']);
  assert.deepEqual(q('bench pr'), ['a', 'b']);
  assert.deepEqual(q('incline'), ['b']);
  assert.deepEqual(q('zzz'), []);
  // Arabic search
  assert.deepEqual(ids(filterExercises(LIB, { ...EMPTY_FILTER, query: 'البنش' }, 'ar')), ['a', 'b']);
});

test('chips and favourites combine with the search', () => {
  assert.deepEqual(ids(filterExercises(LIB, { ...EMPTY_FILTER, muscle: 'chest' }, 'en')), ['a', 'b']);
  assert.deepEqual(ids(filterExercises(LIB, { ...EMPTY_FILTER, muscle: 'chest', favoritesOnly: true }, 'en')), ['a']);
  assert.deepEqual(ids(filterExercises(LIB, { ...EMPTY_FILTER, query: 'row', favoritesOnly: true }, 'en')), ['c']);
});

test('favourite toast texts exist in both languages', () => {
  assert.equal(ar.library.favoriteAdded, 'أُضيف إلى المفضلة');
  assert.equal(en.library.favoriteAdded, 'Added to favorites');
  assert.ok(ar.library.favoriteRemoved && en.library.favoriteRemoved);
});

test('wiring: sliding chips, animated list without first-render animation, star pop + haptic + toast', () => {
  const lib = src('app/(tabs)/library.tsx');
  assert.match(lib, /<SlidingChips<Muscle>/);
  assert.match(lib, /<Reanimated\.FlatList/);
  assert.match(lib, /skipEnteringExitingAnimations/);
  assert.match(lib, /itemLayoutAnimation=\{listLayout\}/);
  assert.match(lib, /haptics\.select\(\)/);
  assert.match(lib, /<Snackbar content=\{snack\}/);
  for (const b of lib.match(/(FadeIn|FadeOut|LinearTransition)\.duration\(\d+\)[^;]*/g) ?? []) assert.match(b, /reduceMotion\(ReduceMotion\.System\)/);
  const chips = src('ui/SlidingChips.tsx');
  assert.match(chips, /styles\.ltr/); // highlight layer pinned LTR, positioned from physical x
  const hl = src('ui/useSlidingHighlight.ts');
  assert.match(hl, /reduceMotion: ReduceMotion\.System/);
});

test('review fix: rows fade in only right after a filter change, not when scrolled into view', () => {
  const lib = src('app/(tabs)/library.tsx');
  assert.match(lib, /entering=\{animateIn \? rowEntering : undefined\}/);
  assert.match(lib, /animateIn=\{Date\.now\(\) - filterChangedAt\.current < FILTER_ANIM_WINDOW_MS\}/);
});
