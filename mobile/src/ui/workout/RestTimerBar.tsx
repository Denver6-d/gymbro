import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Vibration, View } from 'react-native';
import { Text } from '../FontText';
import { useTranslation } from 'react-i18next';
import { exerciseName } from '@/domain/exerciseSearch';
import { isRunning, remainingMs, type RestTimer } from '@/domain/restTimer';
import { formatDuration } from '@/domain/workoutTime';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useActiveWorkout } from '@/state/ActiveWorkoutContext';
import { Icon } from '../Icon';
import { ProgressRing } from '../ProgressRing';
import { TOUCH, useTheme } from '../theme';

/** Countdown refresh while running (the ring animates linearly between ticks). */
const TICK_MS = 250;

/** Re-render often enough for a smooth countdown while running. */
function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

function Btn({
  label,
  onPress,
  primary,
  icon,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  icon?: 'play' | 'pause';
}) {
  const theme = useTheme();
  const fg = primary ? theme.onPrimary : theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        primary && styles.btnPrimary,
        {
          backgroundColor: primary ? (pressed ? theme.primaryPressed : theme.primary) : pressed ? theme.border : theme.surfaceRaised,
          borderColor: primary ? theme.primary : theme.border,
        },
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={fg} fill={fg} /> : null}
      {/* Four buttons share a 360dp row: longer Arabic labels shrink to fit instead of "…". */}
      <Text
        style={[styles.btnText, { color: fg }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        maxFontSizeMultiplier={1.2}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Sticky rest timer at the bottom of the workout screen. */
export function RestTimerBar({ timer }: { timer: RestTimer }) {
  const { t } = useTranslation();
  const { language, isRTL } = useAppLocale();
  const theme = useTheme();
  const { state, pauseRest, resumeRest, resetRest, adjustRest, dismissRest } = useActiveWorkout();
  const running = isRunning(timer);
  // Tick only while counting down; stops by itself once the end time has passed.
  const now = useNow(running && (timer.endsAt ?? 0) > Date.now());
  // Date.now() while running: on the render that resumes/starts the countdown, `now` is still the
  // old tick (the interval restarts in an effect), which would flash a too-long time.
  const left = remainingMs(timer, running ? Math.max(now, Date.now()) : now);
  const finished = running && left === 0;

  // Vibrate once when the countdown reaches zero while the app is open
  // (if it ended while the app was closed, the system notification already alerted).
  const prevLeft = useRef(left);
  useEffect(() => {
    if (prevLeft.current > 0 && left === 0 && running) Vibration.vibrate([0, 400, 200, 400]);
    prevLeft.current = left;
  }, [left, running]);

  const workout = state.status === 'ready' ? state.workout : null;
  const we = timer.workoutExerciseId ? workout?.exercises.find((e) => e.id === timer.workoutExerciseId) : undefined;
  const progress = timer.durationMs > 0 ? Math.min(1, left / timer.durationMs) : 0;

  if (finished) {
    return (
      <View style={[styles.bar, { backgroundColor: theme.success, borderTopColor: theme.success }]}>
        <View style={styles.doneRow}>
          <Icon name="check" size={28} strokeWidth={3} color={theme.onSuccess} />
          <Text style={[styles.doneText, { color: theme.onSuccess }]}>{t('workout.rest.done')}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={dismissRest}
            style={[styles.dismiss, { borderColor: theme.onSuccess }]}
            hitSlop={6}
          >
            <Text style={{ color: theme.onSuccess, fontWeight: '700', fontSize: 16 }}>{t('workout.rest.dismiss')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.bar, { backgroundColor: theme.surface, borderTopColor: theme.primary }]}>
      <View style={styles.topRow}>
        {/* Drains as the rest runs out, one step per TICK_MS (no per-frame SVG redraws; steps this
            small are invisible on a 64 dp ring). */}
        <ProgressRing fraction={progress} size={64} stroke={6} duration={0} color={running ? theme.primary : theme.textMuted}>
          <Icon name="timer" size={22} color={running ? theme.primary : theme.textMuted} />
        </ProgressRing>
        <View style={styles.info}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: theme.textMuted }]} numberOfLines={1}>
              {running ? t('workout.rest.title') : t('workout.rest.paused')}
              {we ? ` · ${exerciseName(we, language)}` : ''}
            </Text>
          </View>
          <Text
            // Digits alone carry no direction, so align explicitly to match the label above.
            style={[
              styles.time,
              {
                color: running ? theme.text : theme.textMuted,
                textAlign: isRTL ? 'right' : 'left',
                writingDirection: isRTL ? 'rtl' : 'ltr',
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatDuration(left)}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('workout.rest.skip')} onPress={dismissRest} style={styles.skip} hitSlop={6}>
          <View style={styles.skipRow}>
            <Text style={{ color: theme.textMuted, fontSize: 15, fontWeight: '600' }}>{t('workout.rest.skip')}</Text>
            <Icon name="close" size={16} color={theme.textMuted} />
          </View>
        </Pressable>
      </View>
      <View style={styles.controls}>
        <Btn label={t('workout.rest.minus')} onPress={() => adjustRest(-15)} />
        <Btn
          label={running ? t('workout.rest.pause') : t('workout.rest.resume')}
          icon={running ? 'pause' : 'play'}
          onPress={running ? pauseRest : resumeRest}
          primary
        />
        <Btn label={t('workout.rest.reset')} onPress={resetRest} />
        <Btn label={t('workout.rest.plus')} onPress={() => adjustRest(15)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  skipRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { borderTopWidth: 2, paddingHorizontal: 12, paddingBottom: 10, paddingTop: 6, gap: 8 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  info: { flex: 1 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  time: { fontSize: 48, lineHeight: 60, fontWeight: '800', fontVariant: ['tabular-nums'] },
  skip: { paddingHorizontal: 8, height: TOUCH, justifyContent: 'center' },
  controls: { flexDirection: 'row', gap: 8 },
  btn: {
    flex: 1,
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 4,
  },
  // The main action gets more room: pause/resume is what's tapped most mid-set.
  btnPrimary: { flex: 1.4 },
  btnText: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  doneRow: { flexDirection: 'row', alignItems: 'center', minHeight: TOUCH + 16, paddingTop: 6, gap: 10 },
  doneText: { flex: 1, fontSize: 22, fontWeight: '800' },
  dismiss: { borderWidth: 2, borderRadius: 10, paddingHorizontal: 14, height: TOUCH, justifyContent: 'center' },
});
