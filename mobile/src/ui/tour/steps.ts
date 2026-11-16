/**
 * Guided tour steps, in order. Pure data (tested in Node).
 *
 * The whole tour runs on the HOME screen and never navigates: tab buttons are always visible
 * in the tab bar, and the other two targets live on Home. Each step highlights the element
 * registered under `key`; the spotlight is drawn around that element's MEASURED rectangle,
 * never from an index or fixed position, so it is identical in RTL and LTR.
 *
 * During the tour, tapping the highlighted element only advances the tour (its normal action,
 * e.g. switching tab, is suppressed). A step whose element can't be measured is skipped.
 */
export type TourTargetKey =
  | 'tab-home'
  | 'tab-workout'
  | 'tab-library'
  | 'tab-programs'
  | 'tab-history'
  | 'home-free-workout'
  | 'settings-button';

export type TourStep = { key: TourTargetKey; titleKey: string; textKey: string };

const step = (key: TourTargetKey): TourStep => ({
  key,
  titleKey: `tour.steps.${key}.title`,
  textKey: `tour.steps.${key}.text`,
});

export const TOUR_STEPS: TourStep[] = [
  step('tab-home'),
  step('tab-workout'),
  step('tab-library'),
  step('tab-programs'),
  step('tab-history'),
  step('home-free-workout'),
  step('settings-button'),
];

/** Tab route name (file in src/app/(tabs)) → tour key. The tab layout builds its buttons from this. */
export const TAB_TOUR_KEYS = {
  index: 'tab-home',
  workout: 'tab-workout',
  library: 'tab-library',
  programs: 'tab-programs',
  history: 'tab-history',
} as const satisfies Record<string, TourTargetKey>;
