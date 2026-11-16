import { useEffect, useMemo, useState } from 'react';
import { Alert, Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Workout } from '@/data';
import { useActiveWorkout } from '@/state/ActiveWorkoutContext';
import { useSettings } from '@/state/SettingsContext';
import { useTodayPlan } from '@/state/useTodayPlan';
import { TodayCard } from '@/ui/TodayCard';
import { formatDuration } from '@/domain/workoutTime';
import { formatVolume } from '@/domain/units';
import { setsProgress, summarizeWorkout } from '@/domain/volume';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { IconLabel } from '@/ui/IconLabel';
import { StatNumber } from '@/ui/StatNumber';
import { ExerciseCard } from '@/ui/workout/ExerciseCard';
import { RecordToast } from '@/ui/workout/RecordToast';
import { RestTimerBar } from '@/ui/workout/RestTimerBar';
import { AppText } from '@/ui/AppText';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ElapsedTimer } from '@/ui/ElapsedTimer';
import { EmptyState } from '@/ui/EmptyState';
import { Icon } from '@/ui/Icon';
import { SaveIndicator } from '@/ui/SaveIndicator';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { useTheme } from '@/ui/theme';
import { BottomSheet } from '@/ui/BottomSheet';
import { ExercisePicker } from '@/ui/ExercisePicker';
import { AnimatedNumber } from '@/ui/AnimatedNumber';
import { ProgressRing } from '@/ui/ProgressRing';

/** onStartedFree: a free workout was just started (the exercise sheet opens next). */
function NoActiveWorkout({ onStartedFree }: { onStartedFree: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { start, startFromDay } = useActiveWorkout();
  const { state: today } = useTodayPlan();
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);

  const begin = async (op: () => Promise<boolean>) => {
    if (starting) return false;
    setStarting(true);
    setFailed(false);
    const ok = await op();
    if (!ok) setFailed(true);
    setStarting(false);
    return ok;
  };

  const program = today.status === 'ready' ? today.program : null;
  const suggestion = today.status === 'ready' ? today.suggestion : null;

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.noActive}>
      {program && suggestion ? (
        <TodayCard
          program={program}
          suggestion={suggestion}
          starting={starting}
          onStartDay={(day) => begin(() => startFromDay(program, day))}
        />
      ) : today.status === 'ready' ? (
        <Card>
          <IconLabel icon="programs" variant="heading">{t('workout.today.noProgram')}</IconLabel>
          <AppText variant="muted">{t('workout.today.noProgramBody')}</AppText>
          <View style={styles.row}>
            <Button
              label={t('workout.today.openPrograms')}
              variant="secondary"
              icon={<Icon name="programs" size={18} color={theme.text} />}
              onPress={() => router.navigate('/programs')}
            />
          </View>
        </Card>
      ) : null}

      <Card>
        <IconLabel icon="dumbbell" variant="heading">{t('workout.emptyTitle')}</IconLabel>
        <AppText variant="muted">{program ? t('workout.today.orFree') : t('workout.emptyBody')}</AppText>
        <View style={styles.row}>
          <Button
            label={starting ? t('workout.starting') : t('workout.startFree')}
            variant={program ? 'secondary' : 'primary'}
            onPress={async () => {
              if (await begin(() => start(t('workout.defaultName')))) onStartedFree();
            }}
            disabled={starting}
          />
        </View>
      </Card>
      {failed ? <AppText style={{ color: theme.danger, textAlign: 'center' }}>{t('workout.startFailed')}</AppText> : null}
    </ScrollView>
  );
}

/** Live progress under the clock: exercises done, completed sets, working volume. */
function LiveStats({ workout }: { workout: Workout }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { settings } = useSettings();
  // Same rules as the finish summary, so these numbers match what gets saved.
  const s = summarizeWorkout(workout, Date.now());
  const p = setsProgress(workout); // p.done === s.completedSets
  const tile = [styles.tile, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }];
  const setsLabel = t('workout.summary.completedSets');
  return (
    <View style={styles.stats}>
      <View style={tile}>
        <StatNumber size="md" label={t('workout.summary.exercises')} value={String(s.exercisesDone)} />
      </View>
      {/* Completed sets out of all sets added, with a ring that fills as sets are ticked off. */}
      <View style={tile} accessible accessibilityLabel={`${setsLabel}: ${t('workout.setsOf', { done: p.done, total: p.total })}`}>
        <AppText variant="small" numberOfLines={2} style={styles.tileLabel}>
          {setsLabel}
        </AppText>
        <View style={styles.ringRow}>
          <ProgressRing fraction={p.fraction} size={22} stroke={3} color={p.total > 0 && p.done === p.total ? theme.success : theme.primary} />
          {/* "12/24" always reads left to right (as numbers do in Arabic too); the total is small
              so the done count keeps the same size as the neighbouring tiles' numbers. */}
          <View style={styles.fractionRow}>
            <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit style={styles.ringValue}>
              {String(p.done)}
            </AppText>
            <AppText variant="small" numberOfLines={1}>{`/${p.total}`}</AppText>
          </View>
        </View>
      </View>
      {(() => {
        const volume = formatVolume(s.volumeKg, settings.weightUnit, localeTag(language));
        const label = t('workout.summary.volume');
        return (
          // Read as one item with the final value (never a number mid-count).
          <View style={tile} accessible accessibilityLabel={`${label}: ${volume}`}>
            <AnimatedNumber
              value={s.volumeKg}
              fromValueOnMount
              render={(v) => <StatNumber size="md" label={label} value={formatVolume(v, settings.weightUnit, localeTag(language))} />}
            />
          </View>
        );
      })()}
    </View>
  );
}

function ActiveWorkoutView({
  workout,
  pickerOpen,
  setPickerOpen,
}: {
  workout: Workout;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { settings } = useSettings();
  const { saveStatus, discard, lastPerformance, startRest, pauseWorkout, resumeWorkout } = useActiveWorkout();
  const paused = workout.pausedAt !== null;

  const confirmDiscard = () =>
    Alert.alert(t('workout.discardTitle'), t('workout.discardBody'), [
      { text: t('workout.cancel'), style: 'cancel' },
      { text: t('workout.discardConfirm'), style: 'destructive', onPress: () => void discard() },
    ]);

  return (
    <View style={[styles.fill, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Taps on ✓ / ± register on the first touch even while the keyboard is open. */}
        <Card>
          <AppText variant="heading" numberOfLines={2}>{workout.name}</AppText>
          {workout.programName ? (
            <IconLabel icon="programs" variant="muted" iconColor={theme.textMuted} iconSize={16}>
              {t('workout.programLine', { program: workout.programName, day: workout.programDayName ?? '' })}
            </IconLabel>
          ) : null}
          <View style={styles.timerRow}>
            <View style={styles.flex}>
              <AppText variant="small">{t('workout.elapsed')}</AppText>
              <ElapsedTimer
                workout={workout}
                size="display"
                style={{ color: paused ? theme.textMuted : theme.text }}
              />
            </View>
            <View style={styles.pauseBtn}>
              <Button
                label={paused ? t('workout.resume') : t('workout.pause')}
                variant={paused ? 'primary' : 'secondary'}
                icon={
                  <Icon
                    name={paused ? 'play' : 'pause'}
                    size={18}
                    color={paused ? theme.onPrimary : theme.text}
                    fill={paused ? theme.onPrimary : theme.text}
                  />
                }
                onPress={paused ? resumeWorkout : pauseWorkout}
              />
            </View>
          </View>
          {paused ? <ErrorText>{t('workout.pausedNote')}</ErrorText> : null}
          <LiveStats workout={workout} />
          <SaveIndicator
            status={saveStatus}
            labels={{ saving: t('workout.saving'), saved: t('workout.saved'), error: t('workout.saveError') }}
          />
          {!workout.restTimer ? (
            <View style={styles.row}>
              <Button
                label={t('workout.rest.start', { time: formatDuration(settings.defaultRestSeconds * 1000) })}
                variant="secondary"
                icon={<Icon name="timer" size={18} color={theme.text} />}
                onPress={() => startRest(null)}
              />
            </View>
          ) : null}
        </Card>

        {workout.exercises.length === 0 ? (
          <Card>
            <IconLabel icon="plus" variant="heading">{t('workout.noExercisesTitle')}</IconLabel>
            <AppText variant="muted">{t('workout.noExercisesBody')}</AppText>
          </Card>
        ) : (
          workout.exercises.map((we, i) => (
            <ExerciseCard
              key={we.id}
              exercise={we}
              index={i}
              isLast={i === workout.exercises.length - 1}
              unit={settings.weightUnit}
              last={lastPerformance[we.exerciseId]}
            />
          ))
        )}

        <View style={styles.row}>
          <Button
            label={t('workout.addExercises')}
            variant="secondary"
            size="lg"
            icon={<Icon name="plus" size={22} color={theme.text} strokeWidth={2.4} />}
            onPress={() => setPickerOpen(true)}
          />
        </View>

        <View style={[styles.row, styles.finish]}>
          <Button
            label={t('workout.finish')}
            size="lg"
            icon={<Icon name="check" size={22} color={theme.onPrimary} strokeWidth={2.6} />}
            onPress={() => {
              Keyboard.dismiss(); // blur a focused set field so its typed value is saved first
              router.push('/session/finish');
            }}
          />
        </View>

        <View style={[styles.row, styles.discard]}>
          <Button
            label={t('workout.discard')}
            variant="danger"
            icon={<Icon name="trash" size={18} color={theme.danger} />}
            onPress={confirmDiscard}
          />
        </View>
      </ScrollView>
      {workout.restTimer ? <RestTimerBar timer={workout.restTimer} /> : null}
      <RecordToast workout={workout} />
      <WorkoutPickerSheet workout={workout} visible={pickerOpen} onClose={() => setPickerOpen(false)} />
    </View>
  );
}

/** Bottom sheet to pick exercises for the active workout (same picker as the add-exercises screen). */
function WorkoutPickerSheet({ workout, visible, onClose }: { workout: Workout; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { addExercises } = useActiveWorkout();
  const inTarget = useMemo(() => new Set(workout.exercises.map((e) => e.exerciseId)), [workout.exercises]);
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('workout.picker.title')}>
      <ExercisePicker inTarget={inTarget} inLabel={t('workout.picker.inWorkout')} onConfirm={addExercises} onDone={onClose} />
    </BottomSheet>
  );
}

export default function WorkoutScreen() {
  const { state, reload } = useActiveWorkout();
  // Lives here so it survives the switch from "no workout" to the new active workout.
  const [pickerOpen, setPickerOpen] = useState(false);
  // The sheet is its own window, above every screen: it may only be open on this tab, and only
  // with a workout to add to. Leaving the tab (or a start whose re-read failed) cancels the request,
  // so it never pops up later out of nowhere.
  const focused = useIsFocused();
  const hasWorkout = state.status === 'ready' && state.workout !== null;
  useEffect(() => {
    if (!focused || (state.status === 'ready' && !hasWorkout)) setPickerOpen(false);
  }, [focused, state.status, hasWorkout]);
  if (state.status === 'loading') return <LoadingState />;
  if (state.status === 'error') return <ErrorState onRetry={reload} />;
  return state.workout ? (
    <ActiveWorkoutView workout={state.workout} pickerOpen={pickerOpen && focused} setPickerOpen={setPickerOpen} />
  ) : (
    <NoActiveWorkout onStartedFree={() => setPickerOpen(true)} />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 10, gap: 12, paddingBottom: 40 },
  noActive: { padding: 12, gap: 12, paddingBottom: 32 },
  row: { flexDirection: 'row' },
  flex: { flex: 1 },
  timerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  finish: { marginTop: 12 },
  discard: { marginTop: 4 },
  pauseBtn: { flexDirection: 'row', minWidth: 132 },
  stats: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10 },
  // Same label block as StatNumber md tiles, so the three numbers line up.
  tileLabel: { minHeight: 40 },
  ringRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  fractionRow: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1, direction: 'ltr' },
  ringValue: { flexShrink: 1, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
