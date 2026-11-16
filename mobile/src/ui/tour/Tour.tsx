import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { BackHandler, Pressable, StyleSheet, View, type HostInstance } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useSettings } from '@/state/SettingsContext';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { Text } from '../FontText';
import { FadeIn } from '../motion';
import { darkTheme, ForceDarkTheme, radius, space, TOUCH } from '../theme';
import { TOUR_STEPS, type TourTargetKey } from './steps';
import {
  createTourController,
  measureSpotlight,
  overlayDecision,
  returnHomeThenStart,
  sameRect,
  shouldMarkTourDone,
  spotlightLayout,
  stepCounter,
  TargetRegistry,
  type Rect,
  type TourController,
} from './tourModel';

type TargetRef = RefObject<HostInstance | null>;

type TourApi = {
  /** Return to Home, then run the tour from the first step. `onFinish` runs after finish or skip. */
  start: (onFinish?: () => void) => void;
  register: (key: TourTargetKey, ref: TargetRef) => () => void;
  /**
   * Called by a target when pressed. Advances if it is highlighted. True while the tour runs:
   * the element must then skip its normal action (the tour never navigates).
   */
  notifyPress: (key: TourTargetKey) => boolean;
  /** True while a tour is on screen (first run or replay). */
  isActive: () => boolean;
};

const TourContext = createContext<TourApi | null>(null);
/** True while the tour runs or is about to start (screens freeze scrolling meanwhile). */
const TourActiveContext = createContext(false);

export const useTourActive = () => useContext(TourActiveContext);

/**
 * Focus of the screen around this component. Only for targets INSIDE a screen (Home's header
 * and content): an unfocused tab stays mounted at the same place and would be measured.
 * Never used for tab-bar buttons — each one sits in its own route's navigation context, so it
 * would only count as "focused" for the tab currently open.
 */
function useFocusedOrTrue(): boolean {
  try {
    return useIsFocused();
  } catch {
    return true;
  }
}

/**
 * Registers an element as a tour target under `key`. Put the returned ref on a native
 * View/Pressable. `whileFocused` limits it to when its screen is focused (screen content only).
 */
export function useTourTarget(key: TourTargetKey, opts: { whileFocused?: boolean } = {}) {
  const api = useContext(TourContext);
  const ref = useRef<HostInstance>(null);
  const focused = useFocusedOrTrue();
  const active = !opts.whileFocused || focused;
  useEffect(() => (active ? api?.register(key, ref) : undefined), [api, key, active]);
  return ref;
}

/**
 * Call at the start of the element's onPress: `if (tourPress()) return;`. Returns true while the
 * tour runs (the tap only advances the tour), false otherwise (do the normal action).
 */
export function useTourPress(key: TourTargetKey) {
  const api = useContext(TourContext);
  return useCallback(() => api?.notifyPress(key) ?? false, [api, key]);
}

export function useTour(): TourApi {
  const api = useContext(TourContext);
  if (!api) throw new Error('useTour must be used inside TourProvider');
  return api;
}

/** Re-measure while a step is up (layout changes, font scaling, rotation). */
const POLL_MS = 100;
/** Per-call timeout for measureInWindow (a detached view may never answer). */
const MEASURE_TIMEOUT_MS = 250;
const DIM = 'rgba(0,0,0,0.78)';

/**
 * Lives above the navigator (root layout) and keeps its own step index. The tour runs on Home
 * and never navigates; while it runs, presses on targets don't do their normal action.
 */
export function TourProvider({ children }: { children: ReactNode }) {
  const { update } = useSettings();
  const registry = useRef(new TargetRegistry<TargetRef>()).current;
  const [step, setStep] = useState<number | null>(null);
  const onFinishRef = useRef<(() => void) | undefined>(undefined);
  const updateRef = useRef(update);
  updateRef.current = update;
  /** When a card was last on screen (safety net: close if none for NO_CARD_CLOSE_MS). */
  const lastCardAt = useRef(0);
  /** Between "replay" and the actual start (the short wait for Home to settle). */
  const startingRef = useRef(false);
  const [starting, setStarting] = useState(false);
  /** Whether any card was on screen during this run (decides if "completed" is saved). */
  const cardShownRef = useRef(false);

  const controllerRef = useRef<TourController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = createTourController(TOUR_STEPS, {
      onChange: setStep,
      onComplete: (end) => {
        // Shown once: finishing or skipping both count. If it closed by itself before any card was
        // seen (e.g. slow cold start), it is NOT marked done, so it shows again next launch.
        if (shouldMarkTourDone(end, cardShownRef.current)) {
          void updateRef.current('onboarding', (o) => ({ ...o, tourDone: true }));
        } else if (__DEV__) {
          console.warn(`[tour] closed (${end}) before any card was shown; not marked completed`);
        }
        const cb = onFinishRef.current;
        onFinishRef.current = undefined;
        cb?.();
      },
    });
  }
  const controller = controllerRef.current;

  const api = useMemo<TourApi>(
    () => ({
      start: (onFinish) => {
        if (controller.index !== null || startingRef.current) return; // already running / starting
        startingRef.current = true;
        setStarting(true);
        onFinishRef.current = onFinish;
        returnHomeThenStart(
          router,
          () => {
            startingRef.current = false;
            setStarting(false);
            cardShownRef.current = false;
            lastCardAt.current = Date.now();
            controller.start();
          },
          (fn, ms) => setTimeout(fn, ms),
        );
      },
      register: (key, ref) => registry.register(key, ref),
      // While starting, taps are swallowed too: nothing may navigate away from Home.
      notifyPress: (key) => startingRef.current || controller.pressed(key),
      isActive: () => controller.index !== null,
    }),
    [registry, controller],
  );

  return (
    <TourContext.Provider value={api}>
      <TourActiveContext.Provider value={step !== null || starting}>
        {children}
        {starting ? <View {...block} style={StyleSheet.absoluteFill} /> /* invisible: holds taps for ≤ 400 ms */ : null}
        {step !== null ? (
          <ForceDarkTheme>
            <TourOverlay
              key={step}
              index={step}
              registry={registry}
              controller={controller}
              lastCardAt={lastCardAt}
              cardShown={cardShownRef}
            />
          </ForceDarkTheme>
        ) : null}
      </TourActiveContext.Provider>
    </TourContext.Provider>
  );
}

/** Blocks every touch that lands on it. */
const block = { onStartShouldSetResponder: () => true } as const;

function TourOverlay({
  index,
  registry,
  controller,
  lastCardAt,
  cardShown,
}: {
  index: number;
  registry: TargetRegistry<TargetRef>;
  controller: TourController;
  lastCardAt: { current: number };
  cardShown: { current: boolean };
}) {
  const { t } = useTranslation();
  const { direction } = useAppLocale();
  const insets = useSafeAreaInsets();
  const step = TOUR_STEPS[index];
  const isLast = index === TOUR_STEPS.length - 1;
  const overlayRef = useRef<HostInstance>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [cardHeight, setCardHeight] = useState<number | undefined>(undefined);

  // Android back does nothing during the tour (Skip is on the card).
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  // Measure the registered element; keep re-measuring while the step is up.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = Date.now();
    let lastSeen: number | null = null;
    let previous: Rect | null = null; // last raw measurement
    let shown: Rect | null = null; // what the spotlight is drawn around
    const tick = async () => {
      const raw = await measureSpotlight(registry.get(step.key)?.current, overlayRef.current, MEASURE_TIMEOUT_MS);
      if (cancelled) return;
      const now = Date.now();
      // Only a STABLE position is drawn (two equal measurements in a row): cards on Home slide
      // in for ~0.3 s, and highlighting mid-slide would make the spotlight jump. While the
      // element moves, the last stable spotlight stays; if it disappears, the spotlight goes.
      const stable = raw !== null && sameRect(previous, raw);
      previous = raw;
      if (raw === null) shown = null;
      else if (stable) shown = raw;
      if (shown) {
        lastSeen = now;
        lastCardAt.current = now;
        cardShown.current = true;
      }
      const decision = overlayDecision({
        measured: shown !== null,
        msWithoutMeasure: now - (lastSeen ?? startedAt),
        msWithoutCard: now - lastCardAt.current,
      });
      const next = shown;
      setRect((prev) => (sameRect(prev, next) ? prev : next));
      if (decision === 'skip') {
        if (__DEV__) console.warn(`[tour] skipped "${step.key}": not measurable (registered: ${registry.keys().join(', ') || 'none'})`);
        controller.missing(index);
        return;
      }
      if (decision === 'close') {
        if (__DEV__) console.warn('[tour] closed: no card could be shown for 2 s');
        controller.abort();
        return;
      }
      timer = setTimeout(tick, POLL_MS);
    };
    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [step.key, registry, controller, index, lastCardAt, cardShown]);

  const layout = rect && size ? spotlightLayout(rect, size, { cardHeight, insetTop: insets.top, insetBottom: insets.bottom }) : null;

  return (
    // measureInWindow reports physical x. The root view is RTL in Arabic and RN treats left/right
    // as start/end under RTL, so this layer is pinned to LTR: `left` is the left edge here.
    <View
      ref={overlayRef}
      collapsable={false}
      style={[StyleSheet.absoluteFill, { direction: 'ltr' }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((s) => (s && s.w === width && s.h === height ? s : { w: width, h: height }));
      }}
      // Until the spotlight is ready the layer is invisible but still swallows taps (≤ 600 ms).
      {...(layout ? { pointerEvents: 'box-none' as const } : block)}
    >
      {layout ? (
        <>
          {/* Hole over the element stays open: tapping it advances the tour (its own action is suppressed). */}
          {layout.blockers.map((b, i) => (
            <View key={i} {...block} style={[styles.abs, b, { backgroundColor: DIM }]} />
          ))}
          <View pointerEvents="none" style={[styles.abs, styles.ring, layout.ring, { borderColor: darkTheme.primary }]} />
          <View style={[styles.abs, styles.cardWrap, layout.card]} pointerEvents="box-none">
            <FadeIn slide={'top' in layout.card ? -8 : 8} duration={250}>
              {/* The card follows the language direction; only the geometry around it is physical. */}
              <View
                onLayout={(e) => setCardHeight(Math.ceil(e.nativeEvent.layout.height))}
                accessibilityLiveRegion="polite"
                style={[styles.card, { direction, backgroundColor: darkTheme.bg, borderColor: darkTheme.border }]}
              >
                <AppText variant="small">{t('tour.progress', stepCounter(TOUR_STEPS, index, (k) => !!registry.get(k)?.current))}</AppText>
                <AppText variant="heading" accessibilityRole="header">
                  {t(step.titleKey)}
                </AppText>
                <AppText variant="body">{t(step.textKey)}</AppText>
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={controller.skip}
                    hitSlop={8}
                    style={({ pressed }) => [styles.skip, { opacity: pressed ? 0.5 : 1 }]}
                  >
                    <Text style={[styles.skipText, { color: darkTheme.textMuted }]}>{t('tour.skip')}</Text>
                  </Pressable>
                  <View style={styles.next}>
                    <Button label={isLast ? t('tour.finish') : t('tour.next')} onPress={() => controller.next(index)} />
                  </View>
                </View>
              </View>
            </FadeIn>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  ring: { borderWidth: 2, borderRadius: radius.md },
  cardWrap: { left: space.lg, right: space.lg },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, marginTop: space.xs },
  skip: { minHeight: TOUCH, justifyContent: 'center', paddingHorizontal: space.xs },
  skipText: { fontSize: 15, fontWeight: '600' },
  next: { flexDirection: 'row', minWidth: 120 },
});
