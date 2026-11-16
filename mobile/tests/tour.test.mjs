import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TAB_TOUR_KEYS, TOUR_STEPS } from '@/ui/tour/steps';
import {
  createTourController,
  measureSpotlight,
  NO_CARD_CLOSE_MS,
  overlayDecision,
  RETURN_HOME_SETTLE_MS,
  returnHomeThenStart,
  RING_OUTSET,
  shouldMarkTourDone,
  stepCounter,
  spotlightLayout,
  STEP_MEASURE_TIMEOUT_MS,
  TargetRegistry,
} from '@/ui/tour/tourModel';
import { DEFAULT_ONBOARDING_PREFS, launchStage } from '@/domain/onboarding';
import en from '@/i18n/en';
import ar from '@/i18n/ar';

const lookup = (lang, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), lang);
const TAB_KEYS = ['tab-home', 'tab-workout', 'tab-library', 'tab-programs', 'tab-history'];
const tabsLayout = readFileSync(new URL('../src/app/(tabs)/_layout.tsx', import.meta.url), 'utf8');

// ── Steps and texts ──────────────────────────────────────────────────────────

test('steps: the requested order, all on Home, nothing that navigates', () => {
  assert.deepEqual(TOUR_STEPS.map((s) => s.key), [...TAB_KEYS, 'home-free-workout', 'settings-button']);
  for (const s of TOUR_STEPS) assert.deepEqual(Object.keys(s).sort(), ['key', 'textKey', 'titleKey']); // no route
});

test('every step key has its own title and text, in Arabic and English (no orphans)', () => {
  for (const s of TOUR_STEPS) {
    assert.equal(s.titleKey, `tour.steps.${s.key}.title`);
    assert.equal(s.textKey, `tour.steps.${s.key}.text`);
    for (const lang of [en, ar]) {
      assert.equal(typeof lookup(lang, s.titleKey), 'string', s.titleKey);
      assert.ok(lookup(lang, s.textKey).length > 10, s.textKey);
    }
  }
  const keys = TOUR_STEPS.map((s) => s.key).sort();
  assert.deepEqual(Object.keys(en.tour.steps).sort(), keys);
  assert.deepEqual(Object.keys(ar.tour.steps).sort(), keys);
});

test('titles match their targets: الرئيسية، التمرين، المكتبة، البرامج، السجل، الإعدادات', () => {
  const tabOf = {
    'tab-home': 'home', 'tab-workout': 'workout', 'tab-library': 'library',
    'tab-programs': 'programs', 'tab-history': 'history', 'settings-button': 'settings',
  };
  for (const [key, tab] of Object.entries(tabOf)) {
    assert.equal(en.tour.steps[key].title, en.tabs[tab], `en ${key}`);
    assert.equal(ar.tour.steps[key].title, ar.tabs[tab], `ar ${key}`);
  }
  assert.deepEqual(
    ['tab-home', 'tab-workout', 'tab-library', 'tab-programs', 'tab-history', 'settings-button'].map((k) => ar.tour.steps[k].title),
    ['الرئيسية', 'التمرين', 'المكتبة', 'البرامج', 'السجل', 'الإعدادات'],
  );
  assert.equal(ar.tour.steps['home-free-workout'].title, ar.dashboard.freeWorkout); // the button's own label
  assert.equal(ar.tour.next, 'التالي');
  assert.equal(ar.tour.finish, 'إنهاء');
  assert.equal(ar.tour.skip, 'تخطي');
});

// ── Registration of the five tab buttons ─────────────────────────────────────

test('all five tab routes map to their tab key, and the tab layout uses that map for every tab', () => {
  assert.deepEqual(Object.values(TAB_TOUR_KEYS).sort(), [...TAB_KEYS].sort());
  const routes = [...tabsLayout.matchAll(/<Tabs\.Screen\s+name="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual([...routes].sort(), Object.keys(TAB_TOUR_KEYS).sort());
  for (const r of routes) assert.ok(tabsLayout.includes(`tabBarButton: tabButton('${r}')`), `tab "${r}" has no tour button`);
});

test('tab buttons register without a focus condition (each tab item has its own route context)', () => {
  // The cause of the skipped steps: "register while focused" inside the tab bar is true only
  // for the open tab. The tab button must call useTourTarget(tourId) with no whileFocused.
  const button = tabsLayout.slice(tabsLayout.indexOf('function TourTabButton'), tabsLayout.indexOf('const tabButton'));
  assert.match(button, /useTourTarget\(tourId\)/);
  assert.doesNotMatch(button, /whileFocused/);
  // and the five register side by side in one registry, whatever tab is open
  const registry = new TargetRegistry();
  const offs = TAB_KEYS.map((k) => registry.register(k, { key: k }));
  assert.deepEqual(registry.keys().sort(), [...TAB_KEYS].sort());
  offs[1]();
  assert.equal(registry.get('tab-workout'), undefined);
  // an old element unmounting never removes a newer registration under the same key
  const a = {}, b = {};
  const offA = registry.register('tab-home', a);
  registry.register('tab-home', b);
  offA();
  assert.equal(registry.get('tab-home'), b);
});

// ── Controller ───────────────────────────────────────────────────────────────

function setup() {
  const log = { shown: [], completed: 0 };
  const c = createTourController(TOUR_STEPS, {
    onChange: (i) => log.shown.push(i === null ? null : TOUR_STEPS[i].key),
    onComplete: (end) => {
      log.completed += 1;
      log.end = end;
    },
  });
  return { c, log };
}

/** Drives the overlay rule like TourOverlay does, with a fake clock. */
function runTour(measurable, { pressNext = true } = {}) {
  const { c, log } = setup();
  let now = 0;
  let lastCardAt = 0;
  c.start();
  let guard = 0;
  while (c.index !== null && guard++ < 1000) {
    const i = c.index;
    const startedAt = now;
    for (;;) {
      const measured = measurable.has(TOUR_STEPS[i].key);
      if (measured) lastCardAt = now;
      const d = overlayDecision({ measured, msWithoutMeasure: now - startedAt, msWithoutCard: now - lastCardAt });
      if (d === 'show') {
        if (pressNext) c.next(i);
        else c.pressed(TOUR_STEPS[i].key);
        break;
      }
      if (d === 'skip') { c.missing(i); break; }
      if (d === 'close') { c.abort(); break; }
      now += 100;
    }
  }
  return { log, elapsed: now };
}

test('no step is skipped when all targets are measurable: shown sequence = full list', () => {
  const all = new Set(TOUR_STEPS.map((s) => s.key));
  const { log } = runTour(all);
  assert.deepEqual(log.shown.filter(Boolean), TOUR_STEPS.map((s) => s.key));
  assert.equal(log.completed, 1);
  // same when advancing by tapping each highlighted element
  assert.deepEqual(runTour(all, { pressNext: false }).log.shown.filter(Boolean), TOUR_STEPS.map((s) => s.key));
});

test('an unmeasurable target is skipped within the timeout; the rest still show', () => {
  const noFree = new Set(TOUR_STEPS.map((s) => s.key).filter((k) => k !== 'home-free-workout'));
  const { log, elapsed } = runTour(noFree);
  assert.deepEqual(log.shown.filter(Boolean), TOUR_STEPS.map((s) => s.key)); // entered, then skipped
  assert.ok(elapsed <= STEP_MEASURE_TIMEOUT_MS, `took ${elapsed} ms`);
  assert.equal(log.completed, 1);
});

test('nothing measurable: the tour finishes quickly instead of hanging, and is NOT marked completed', () => {
  const { log, elapsed } = runTour(new Set());
  assert.equal(log.completed, 1);
  assert.ok(['exhausted', 'aborted'].includes(log.end));
  assert.equal(shouldMarkTourDone(log.end, false), false); // shows again next launch
  assert.ok(elapsed <= NO_CARD_CLOSE_MS, `took ${elapsed} ms`);
});

test('the overlay never renders without a card', () => {
  // Only "show" draws anything, and it needs a measured target (spotlight + card together).
  for (const msWithoutMeasure of [0, 100, 599, 600, 5000]) {
    for (const msWithoutCard of [0, 1999, 2000, 9000]) {
      assert.equal(overlayDecision({ measured: false, msWithoutMeasure, msWithoutCard }) === 'show', false);
    }
  }
  assert.equal(overlayDecision({ measured: false, msWithoutMeasure: 599, msWithoutCard: 599 }), 'wait');
  assert.equal(overlayDecision({ measured: false, msWithoutMeasure: STEP_MEASURE_TIMEOUT_MS, msWithoutCard: 600 }), 'skip');
  assert.equal(overlayDecision({ measured: false, msWithoutMeasure: 100, msWithoutCard: NO_CARD_CLOSE_MS }), 'close');
  assert.equal(overlayDecision({ measured: true, msWithoutMeasure: 0, msWithoutCard: 0 }), 'show');
});

test('Next advances one step; a repeated tap never skips a step', () => {
  const { c } = setup();
  c.start();
  c.next(0);
  assert.equal(c.index, 1);
  c.next(0);
  assert.equal(c.index, 1);
});

test('during the tour a tap only advances it: the element must not do its normal action', () => {
  const { c } = setup();
  assert.equal(c.pressed('tab-library'), false); // no tour → normal tab switch
  c.start();
  assert.equal(c.pressed('tab-library'), true); // not highlighted: swallowed, no advance, no navigation
  assert.equal(c.index, 0);
  assert.equal(c.pressed('tab-home'), true); // highlighted: advances, no navigation
  assert.equal(TOUR_STEPS[c.index].key, 'tab-workout');
});

test('the last step finishes the tour and saves the "tour completed" flag', () => {
  let prefs = { ...DEFAULT_ONBOARDING_PREFS, lastGreetingDate: '2026-11-15' };
  const c = createTourController(TOUR_STEPS, {
    onChange: () => {},
    onComplete: (end) => {
      if (shouldMarkTourDone(end, true)) prefs = { ...prefs, tourDone: true };
    },
  });
  c.start();
  for (let i = 0; i < TOUR_STEPS.length - 1; i++) c.next(i);
  assert.equal(prefs.tourDone, false);
  c.next(TOUR_STEPS.length - 1); // "إنهاء"
  assert.equal(c.index, null);
  assert.equal(prefs.tourDone, true);
  assert.equal(launchStage({ profileComplete: true, prefs, today: '2026-11-15' }), 'none');
});

test('Skip closes the tour from any step and marks it completed once', () => {
  const { c, log } = setup();
  c.start();
  c.next(0);
  c.skip();
  assert.equal(c.index, null);
  c.skip();
  assert.equal(c.pressed('tab-home'), false);
  assert.equal(log.completed, 1);
});

// ── Never navigates; replay goes Home first ─────────────────────────────────

function fakeNav(canDismiss) {
  const calls = [];
  return {
    calls,
    nav: {
      canDismiss: () => (calls.push('canDismiss'), canDismiss),
      dismissAll: () => calls.push('dismissAll'),
      navigate: (h) => calls.push(`navigate:${h}`),
    },
  };
}

test('replay from Settings returns to Home first, then starts', () => {
  const { calls, nav } = fakeNav(true);
  let scheduled = null;
  const delay = returnHomeThenStart(nav, () => calls.push('start'), (fn, ms) => (scheduled = { fn, ms }));
  assert.deepEqual(calls, ['canDismiss', 'dismissAll', 'navigate:/']); // not started yet
  assert.equal(delay, RETURN_HOME_SETTLE_MS);
  scheduled.fn();
  assert.deepEqual(calls.at(-1), 'start');
});

test('first run (already on Home) starts at once; the tour itself never navigates', () => {
  const { calls, nav } = fakeNav(false);
  returnHomeThenStart(nav, () => calls.push('start'), () => assert.fail('no delay needed'));
  assert.deepEqual(calls, ['canDismiss', 'navigate:/', 'start']);
  // after starting, nothing in the controller can navigate: it only knows onChange/onComplete
  const { c } = setup();
  c.start();
  for (const s of TOUR_STEPS) c.pressed(s.key);
  assert.equal(calls.filter((x) => x.startsWith('navigate')).length, 1);
});

// ── Spotlight comes from measureInWindow, not from an index ─────────────────

const view = (x, y, w, h) => ({ measureInWindow: (cb) => cb(x, y, w, h) });

test('RTL: the spotlight is exactly the measured rectangle of the mirrored tab', async () => {
  const screen = { w: 400, h: 800 };
  const overlay = view(0, 0, screen.w, screen.h);
  // Arabic: Home is the RIGHTMOST tab. An index-based position would put it at x = 0.
  const rtlOrder = ['tab-home', 'tab-library', 'tab-programs', 'tab-workout', 'tab-history'];
  const tabs = Object.fromEntries(rtlOrder.map((k, i) => [k, view(screen.w - (i + 1) * 80, 736, 80, 64)]));
  const home = await measureSpotlight(tabs['tab-home'], overlay);
  assert.deepEqual(home, { x: 320, y: 736, w: 80, h: 64 });
  assert.notEqual(home.x, TOUR_STEPS.findIndex((s) => s.key === 'tab-home') * 80);
  assert.deepEqual(await measureSpotlight(tabs['tab-workout'], overlay), { x: 80, y: 736, w: 80, h: 64 });
  const l = spotlightLayout(home, screen);
  assert.deepEqual(l.ring, { left: 320 - RING_OUTSET, top: 736 - RING_OUTSET, width: 80 + 2 * RING_OUTSET, height: 64 + 2 * RING_OUTSET });
  assert.deepEqual(l.blockers[2], { left: 0, top: 736, width: 320, height: 64 });
});

test('the card always stays inside the safe area, even when it is tall', () => {
  const screen = { w: 360, h: 640 };
  const fit = { cardHeight: 420, insetTop: 24, insetBottom: 48 };
  const below = spotlightLayout({ x: 300, y: 30, w: 48, h: 48 }, screen, fit).card;
  assert.ok(below.top >= fit.insetTop && below.top + fit.cardHeight <= screen.h - fit.insetBottom);
  const above = spotlightLayout({ x: 0, y: 540, w: 72, h: 52 }, screen, fit).card;
  assert.ok(above.bottom >= fit.insetBottom && screen.h - above.bottom - fit.cardHeight >= fit.insetTop);
});

test('unmeasurable targets give no spotlight (so the step is skipped, never misplaced)', async () => {
  const overlay = view(0, 0, 400, 800);
  assert.equal(await measureSpotlight(null, overlay), null);
  assert.equal(await measureSpotlight(view(0, 0, 0, 0), overlay), null);
  assert.equal(await measureSpotlight(view(10, 900, 100, 48), overlay), null);
  assert.equal(await measureSpotlight({ measureInWindow: () => {} }, overlay, 20), null);
  assert.equal(await measureSpotlight({ measureInWindow: () => { throw new Error('gone'); } }, overlay), null);
  assert.deepEqual(await measureSpotlight(view(50, 130, 40, 40), view(0, 30, 400, 800)), { x: 50, y: 100, w: 40, h: 40 });
});

test('"completed" is saved for finish/skip, or once any card was seen; never for a silent auto-close', () => {
  assert.equal(shouldMarkTourDone('finished', false), true);
  assert.equal(shouldMarkTourDone('skipped', false), true);
  assert.equal(shouldMarkTourDone('exhausted', true), true); // user saw some steps
  assert.equal(shouldMarkTourDone('aborted', true), true);
  assert.equal(shouldMarkTourDone('exhausted', false), false);
  assert.equal(shouldMarkTourDone('aborted', false), false);
  const { c, log } = setup();
  c.start();
  c.skip();
  assert.equal(log.end, 'skipped');
  c.start();
  for (let i = 0; i < TOUR_STEPS.length; i++) c.next(i);
  assert.equal(log.end, 'finished');
});

test('step counter counts only steps whose element is on screen', () => {
  const present = (k) => k !== 'home-free-workout'; // e.g. a current program hides that button
  const last = TOUR_STEPS.length - 1;
  assert.deepEqual(stepCounter(TOUR_STEPS, 4, present), { n: 5, total: 6 });
  assert.deepEqual(stepCounter(TOUR_STEPS, last, present), { n: 6, total: 6 }); // no jump 5 → 7
  assert.deepEqual(stepCounter(TOUR_STEPS, 0, () => true), { n: 1, total: TOUR_STEPS.length });
});

test('replay still waits for Home when dismissAll throws', () => {
  const calls = [];
  const nav = {
    canDismiss: () => true,
    dismissAll: () => { throw new Error('busy'); },
    navigate: (h) => calls.push(`navigate:${h}`),
  };
  let ms = null;
  returnHomeThenStart(nav, () => calls.push('start'), (_fn, d) => (ms = d));
  assert.equal(ms, RETURN_HOME_SETTLE_MS);
  assert.deepEqual(calls, ['navigate:/']); // start comes later, not immediately
});