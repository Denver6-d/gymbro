import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { greetingState, greetingVariant, launchStage, type GreetingState } from '@/domain/onboarding';
import { isProfileComplete } from '@/domain/profile';
import { todayIso } from '@/domain/program';
import { useActiveWorkout } from '@/state/ActiveWorkoutContext';
import { loadGreetingInput } from '@/state/greetingInput';
import { useSettings } from '@/state/SettingsContext';
import { useOnForeground } from '@/state/useOnForeground';
import type { Settings } from '@/data';
import { darkTheme, ForceDarkTheme } from '../theme';
import { useTour } from '../tour/Tour';
import { DailyGreeting } from './DailyGreeting';
import { ProfileSetup } from './ProfileSetup';
import { useGreetingControl } from './greetingControl';
import { WelcomeScreen } from './WelcomeScreen';

type Phase =
  | { kind: 'welcome' }
  | { kind: 'profile' }
  | { kind: 'tour' }
  /**
   * content null = still loading what to say (the black screen is already up).
   * forced = asked for from the dev buttons in Settings: shown even during a workout.
   */
  | { kind: 'greeting'; content: { state: GreetingState; variant: number } | null; forced?: boolean }
  | { kind: 'none' };

function phaseFor(settings: Settings): Phase {
  const stage = launchStage({
    profileComplete: isProfileComplete(settings.profile),
    prefs: settings.onboarding,
    today: todayIso(),
  });
  return stage === 'greeting' ? { kind: 'greeting', content: null } : { kind: stage };
}

/**
 * Full-screen layer above the whole app: first-launch welcome → mandatory profile → guided
 * tour, and on later days the once-a-day welcome screen. Decided synchronously from the
 * already-loaded settings, so the app never flashes underneath on launch.
 */
export function OnboardingGate() {
  const { settings, update } = useSettings();
  const tour = useTour();
  const { state: active } = useActiveWorkout();
  const [phase, setPhase] = useState<Phase>(() => phaseFor(settings));
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const markGreetedToday = useCallback(
    () => update('onboarding', (o) => ({ ...o, lastGreetingDate: todayIso() })),
    [update],
  );

  // The first-launch flow counts as today's greeting: no daily screen on top of it or right after.
  const firstRun = phase.kind === 'welcome' || phase.kind === 'tour';
  useEffect(() => {
    if (firstRun) void markGreetedToday();
  }, [firstRun, markGreetedToday]);

  // Tour: runs over the real app; the gate itself shows nothing meanwhile.
  useEffect(() => {
    if (phase.kind === 'tour') tour.start(() => setPhase({ kind: 'none' }));
  }, [phase.kind, tour]);

  // Daily screen: work out the message, then record that today was greeted.
  const greetingLoading = phase.kind === 'greeting' && phase.content === null;
  const forced = phase.kind === 'greeting' && phase.forced === true;
  const activeLoading = active.status === 'loading';
  const workoutInProgress = active.status === 'ready' && active.workout !== null;
  useEffect(() => {
    if (!greetingLoading || (activeLoading && !forced)) return;
    // Never interrupt a workout in progress; try again on a later open.
    if (workoutInProgress && !forced) {
      setPhase({ kind: 'none' });
      return;
    }
    let cancelled = false;
    const now = Date.now();
    loadGreetingInput(now)
      .then((input) => {
        if (cancelled) return;
        const today = todayIso(now);
        setPhase({ kind: 'greeting', forced, content: { state: greetingState(input), variant: greetingVariant(today) } });
        void markGreetedToday();
      })
      .catch((e) => {
        console.warn('Daily greeting skipped', e);
        if (!cancelled) setPhase({ kind: 'none' });
      });
    return () => {
      cancelled = true;
    };
  }, [greetingLoading, forced, activeLoading, workoutInProgress, markGreetedToday]);

  // Dev buttons in Settings: show the daily screen now, whatever the last-greeting date.
  const control = useGreetingControl();
  useEffect(() => {
    control.setHandler(() => {
      if (phaseRef.current.kind !== 'none' || tour.isActive()) return false;
      setPhase({ kind: 'greeting', content: null, forced: true });
      return true;
    });
    return () => control.setHandler(null);
  }, [control, tour]);

  // A new calendar day can start while the app sits in the background.
  useOnForeground(() => {
    // Not over a tour replayed from Settings either.
    if (phaseRef.current.kind !== 'none' || tour.isActive()) return;
    const next = phaseFor(settingsRef.current);
    if (next.kind === 'greeting') setPhase(next);
  });

  // An existing user who updates mid-workout keeps the workout; the mandatory profile comes
  // right after it ends. Until we know whether one is running, only a blank black screen shows.
  const mandatory = phase.kind === 'welcome' || phase.kind === 'profile';
  const deferred = mandatory && workoutInProgress;
  const waiting = mandatory && activeLoading;
  const blocking = (mandatory && !deferred) || phase.kind === 'greeting';
  // Android back cannot leave the welcome, the mandatory profile or the daily screen.
  useEffect(() => {
    if (!blocking) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [blocking]);

  const toProfile = useCallback(() => setPhase({ kind: 'profile' }), []);
  const profileSaved = useCallback(
    () => setPhase(settingsRef.current.onboarding.tourDone ? { kind: 'none' } : { kind: 'tour' }),
    [],
  );

  if (!blocking) return null;
  return (
    <ForceDarkTheme>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: darkTheme.bg }]}>
        <StatusBar style="light" />
        {phase.kind === 'welcome' && !waiting ? <WelcomeScreen onDone={toProfile} /> : null}
        {phase.kind === 'profile' && !waiting ? <ProfileSetup onSaved={profileSaved} /> : null}
        {phase.kind === 'greeting' && phase.content ? (
          <DailyGreeting
            state={phase.content.state}
            variant={phase.content.variant}
            name={settings.profile.name}
            sex={settings.profile.sex}
            onStart={() => setPhase({ kind: 'none' })}
          />
        ) : null}
      </View>
    </ForceDarkTheme>
  );
}
