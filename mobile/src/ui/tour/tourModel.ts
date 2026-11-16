/**
 * Tour logic without React or React Native (tested in Node):
 *  - the step controller (own step index; it never navigates),
 *  - the target registry,
 *  - measuring a target relative to the overlay with measureInWindow,
 *  - the overlay timing rule (spotlight + card, or nothing),
 *  - the spotlight geometry drawn from the measured rectangle.
 */
import type { TourStep, TourTargetKey } from './steps';

// ── Step controller ──────────────────────────────────────────────────────────

/**
 * Why the tour closed. 'finished' / 'skipped' are the user's own choice; 'exhausted' = the
 * remaining steps were all unmeasurable; 'aborted' = the safety net closed it.
 */
export type TourEnd = 'finished' | 'skipped' | 'exhausted' | 'aborted';

export type TourCallbacks = {
  /** New current step (null = tour closed). */
  onChange: (index: number | null) => void;
  /** The tour closed. The provider saves "tour completed" (see shouldMarkTourDone). */
  onComplete: (end: TourEnd) => void;
};

/**
 * Save "tour completed" only if the user actually went through it or chose to skip it.
 * A tour that closed by itself before any card was seen (e.g. a slow cold start) must
 * show again next launch, not be lost forever.
 */
export const shouldMarkTourDone = (end: TourEnd, anyCardShown: boolean) =>
  end === 'finished' || end === 'skipped' || anyCardShown;

export type TourController = {
  readonly index: number | null;
  start: () => void;
  /** "Next"/"Finish" pressed on step `from` (ignored if that step is no longer current: no double skips). */
  next: (from: number) => void;
  /**
   * A tour target was tapped. Advances if it is the highlighted one. Returns true while the tour
   * is running: the element must then NOT do its normal action (no navigation during the tour).
   */
  pressed: (key: TourTargetKey) => boolean;
  /** Step `index` could not be measured in time: skip it instead of highlighting the wrong place. */
  missing: (index: number) => void;
  /** The user's "Skip". */
  skip: () => void;
  /** Safety net: close without it counting as the user's choice. */
  abort: () => void;
};

export function createTourController(steps: TourStep[], cb: TourCallbacks): TourController {
  let index: number | null = null;
  const close = (end: TourEnd) => {
    index = null;
    cb.onChange(null);
    cb.onComplete(end);
  };
  const go = (i: number, endIfPast: TourEnd): void => {
    if (i >= steps.length) return close(endIfPast); // no steps left → finish
    index = i;
    cb.onChange(i);
  };
  return {
    get index() {
      return index;
    },
    start: () => go(0, 'exhausted'),
    next: (from) => {
      if (index !== null && index === from) go(from + 1, 'finished');
    },
    pressed: (key) => {
      if (index === null) return false;
      if (steps[index].key === key) go(index + 1, 'finished');
      return true;
    },
    missing: (i) => {
      if (index !== null && index === i) go(i + 1, 'exhausted');
    },
    skip: () => {
      if (index !== null) close('skipped');
    },
    abort: () => {
      if (index !== null) close('aborted');
    },
  };
}

/** "2 of 6": position among the steps whose element is on screen now (absent ones don't count). */
export function stepCounter(steps: TourStep[], index: number, isPresent: (key: TourStep['key']) => boolean) {
  const present = steps.filter((s, i) => i === index || isPresent(s.key));
  return { n: present.indexOf(steps[index]) + 1, total: present.length };
}

// ── Target registry ──────────────────────────────────────────────────────────

/** Key → element. A later registration under the same key replaces the earlier one. */
export class TargetRegistry<T> {
  private map = new Map<TourTargetKey, T>();
  register(key: TourTargetKey, target: T): () => void {
    this.map.set(key, target);
    return () => {
      if (this.map.get(key) === target) this.map.delete(key);
    };
  }
  get(key: TourTargetKey): T | undefined {
    return this.map.get(key);
  }
  keys(): TourTargetKey[] {
    return [...this.map.keys()];
  }
}

// ── Starting (replay) ────────────────────────────────────────────────────────

export type HomeNav = { canDismiss: () => boolean; dismissAll: () => void; navigate: (href: '/') => void };

/** Delay after leaving another screen, so Home and its tab bar are laid out before measuring. */
export const RETURN_HOME_SETTLE_MS = 400;

/**
 * Go back to Home (closing Settings or any other pushed screen), THEN start the tour.
 * The only navigation the tour ever does. Returns the delay used before `start`.
 */
export function returnHomeThenStart(nav: HomeNav, start: () => void, schedule: (fn: () => void, ms: number) => void): number {
  let left = false;
  try {
    // Set before dismissing: even if dismissAll throws, wait before measuring.
    left = nav.canDismiss();
    if (left) nav.dismissAll();
  } catch {
    // Navigator not ready (cold start): the app is opening on Home anyway.
  }
  try {
    nav.navigate('/');
  } catch {
    // same as above
  }
  const delay = left ? RETURN_HOME_SETTLE_MS : 0;
  if (delay) schedule(start, delay);
  else start();
  return delay;
}

// ── Overlay timing ───────────────────────────────────────────────────────────

/** A target not measurable within this time is skipped. */
export const STEP_MEASURE_TIMEOUT_MS = 600;
/** Safety net: the tour closes if no card has been on screen for this long. */
export const NO_CARD_CLOSE_MS = 2000;

export type OverlayDecision = 'show' | 'wait' | 'skip' | 'close';

/**
 * What the overlay does on each measuring tick. It draws something only for 'show' (spotlight
 * AND card); while 'wait'ing it is invisible. So the user never sees a blank dimmed screen.
 */
export function overlayDecision(i: { measured: boolean; msWithoutMeasure: number; msWithoutCard: number }): OverlayDecision {
  if (i.measured) return 'show';
  if (i.msWithoutCard >= NO_CARD_CLOSE_MS) return 'close';
  if (i.msWithoutMeasure >= STEP_MEASURE_TIMEOUT_MS) return 'skip';
  return 'wait';
}

// ── Measuring ────────────────────────────────────────────────────────────────

export type Rect = { x: number; y: number; w: number; h: number };
export type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };

const measure = (m: Measurable, timeoutMs: number) =>
  new Promise<Rect | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs); // detached views may never answer
    try {
      m.measureInWindow((x, y, w, h) => {
        clearTimeout(timer);
        resolve({ x, y, w, h });
      });
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });

/**
 * The target's rectangle in the overlay's coordinates. Both come from measureInWindow
 * (physical window coordinates), so any offset of the overlay cancels out and RTL mirroring
 * of the layout is already reflected in the numbers. Null = not measurable right now
 * (unmounted, zero size, or not fully on screen).
 */
export async function measureSpotlight(target: Measurable | null | undefined, overlay: Measurable | null | undefined, timeoutMs = 500): Promise<Rect | null> {
  if (!target) return null;
  const t = await measure(target, timeoutMs);
  const o = overlay ? await measure(overlay, timeoutMs) : { x: 0, y: 0, w: 0, h: 0 };
  if (!t || !o || !(t.w > 0 && t.h > 0)) return null;
  const r = { x: t.x - o.x, y: t.y - o.y, w: t.w, h: t.h };
  const inside = r.x >= 0 && r.y >= 0 && (o.w <= 0 || r.x + r.w <= o.w + 0.5) && (o.h <= 0 || r.y + r.h <= o.h + 0.5);
  return inside ? r : null;
}

export const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h);

// ── Geometry ─────────────────────────────────────────────────────────────────

/** Physical box: `left` is the distance from the LEFT edge of the screen in every language. */
export type Box = { left: number; top: number; width: number; height: number };

export type SpotlightLayout = {
  /** Four dimmed, touch-blocking boxes around the hole (top, bottom, left, right). */
  blockers: Box[];
  /** Highlight ring drawn just outside the measured rectangle. */
  ring: Box;
  /** Card placement: below the target if it sits in the upper half, else above; always on screen. */
  card: { top: number } | { bottom: number };
};

export const RING_OUTSET = 4;
export const CARD_GAP = 16;
/** Card height assumed until the real one is measured. */
export const CARD_MIN_H = 240;

export type CardFit = {
  /** Measured card height (large fonts / long Arabic text make it taller). */
  cardHeight?: number;
  /** Safe areas (status bar, navigation bar) the card must stay clear of. */
  insetTop?: number;
  insetBottom?: number;
};

export function spotlightLayout(r: Rect, screen: { w: number; h: number }, fit: CardFit = {}): SpotlightLayout {
  const right = r.x + r.w;
  const bottom = r.y + r.h;
  const blockers: Box[] = [
    { left: 0, top: 0, width: screen.w, height: Math.max(0, r.y) },
    { left: 0, top: bottom, width: screen.w, height: Math.max(0, screen.h - bottom) },
    { left: 0, top: r.y, width: Math.max(0, r.x), height: r.h },
    { left: right, top: r.y, width: Math.max(0, screen.w - right), height: r.h },
  ];
  const ring = { left: r.x - RING_OUTSET, top: r.y - RING_OUTSET, width: r.w + 2 * RING_OUTSET, height: r.h + 2 * RING_OUTSET };
  const cardH = Math.max(fit.cardHeight ?? CARD_MIN_H, 0);
  const minTop = (fit.insetTop ?? 0) + CARD_GAP;
  const minBottom = (fit.insetBottom ?? 0) + CARD_GAP;
  const below = r.y + r.h / 2 < screen.h / 2;
  // Clamp into [safe top, safe bottom]. If the card is taller than the space, the BOTTOM edge
  // wins: Next and Skip sit at the card's bottom and must stay reachable.
  const card = below
    ? { top: Math.min(Math.max(minTop, bottom + CARD_GAP), screen.h - minBottom - cardH) }
    : { bottom: Math.max(minBottom, Math.min(screen.h - r.y + CARD_GAP, screen.h - minTop - cardH)) };
  return { blockers, ring, card };
}
