import { memo, useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/FontText';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { repos, type Program, type ProgramDay, type ProgramExercise, type WeightUnit } from '@/data';
import { useActiveWorkout } from '@/state/ActiveWorkoutContext';
import { NAME_MAX } from '@/domain/customExercise';
import { exerciseName } from '@/domain/exerciseSearch';
import {
  PLAN_REST_MAX,
  PLAN_REST_MIN,
  PLAN_REST_STEP,
  PLAN_SETS_MAX,
  PLAN_SETS_MIN,
  dayPlanStats,
  formatPlannedVolume,
  type PlanPatch,
} from '@/domain/programPlan';
import { MAX_REPS, formatWeightValue, typedWeightToKg, validateWeightKg } from '@/domain/sets';
import { formatDuration } from '@/domain/workoutTime';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useSettings } from '@/state/SettingsContext';
import { programWritesDrained, useProgramEditor } from '@/state/useProgramEditor';
import { AppText } from '@/ui/AppText';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { EmptyState } from '@/ui/EmptyState';
import { Icon } from '@/ui/Icon';
import type { IconName } from '@/ui/icons';
import { MiniStepper } from '@/ui/MiniStepper';
import { SaveIndicator } from '@/ui/SaveIndicator';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

/** Text field that keeps local text while typing and saves on blur. */
function BlurField({
  label,
  value,
  onSave,
  placeholder,
  multiline,
  maxLength,
  keyboardType,
  error,
}: {
  label: string;
  value: string;
  onSave: (text: string) => string | null | void;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  keyboardType?: 'decimal-pad';
  error?: string | null;
}) {
  const [text, setText] = useState(value);
  const [localError, setLocalError] = useState<string | null>(null);
  useEffect(() => setText(value), [value]);
  const commit = () => {
    if (text === value) return setLocalError(null);
    const err = onSave(text);
    setLocalError(err ?? null);
  };
  // Leaving the screen with the field focused removes it without a blur: save then too.
  const commitRef = useRef(commit);
  commitRef.current = commit;
  useEffect(() => () => commitRef.current(), []);
  return (
    <TextField
      label={label}
      value={text}
      onChangeText={setText}
      onBlur={commit}
      placeholder={placeholder}
      multiline={multiline}
      maxLength={maxLength}
      keyboardType={keyboardType}
      error={localError ?? error ?? null}
    />
  );
}

type ExProps = {
  e: ProgramExercise;
  index: number;
  isLast: boolean;
  unit: WeightUnit;
  onUpdate: (id: string, patch: PlanPatch) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onRemove: (id: string) => void;
};

const PlanExerciseCard = memo(function PlanExerciseCard({ e, index, isLast, unit, onUpdate, onMove, onRemove }: ExProps) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const a11y = { decrease: t('programs.days.decrease'), increase: t('programs.days.increase') };
  const rest = e.restSeconds ?? 90;

  const iconBtn = (icon: IconName, label: string, onPress: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.icon, { borderColor: theme.border, opacity: disabled ? 0.3 : pressed ? 0.6 : 1 }]}
    >
      <Icon name={icon} size={20} color={icon === 'close' ? theme.danger : theme.text} />
    </Pressable>
  );

  const saveWeight = (text: string): string | null => {
    if (text.trim() === '') {
      onUpdate(e.id, { targetWeightKg: null });
      return null;
    }
    const kg = typedWeightToKg(text, e.targetWeightKg, unit);
    if (kg === null || Number.isNaN(kg)) return t('workout.sets.errors.invalid');
    const err = validateWeightKg(kg);
    if (err) return t(`workout.sets.errors.${err}`);
    onUpdate(e.id, { targetWeightKg: kg });
    return null;
  };

  return (
    <Card compact>
      <View style={styles.headRow}>
        <AppText variant="heading" style={{ flex: 1 }}>
          {index + 1}. {exerciseName(e, language)}
        </AppText>
        {iconBtn('chevronUp', t('programs.days.moveUp'), () => onMove(e.id, -1), index === 0)}
        {iconBtn('chevronDown', t('programs.days.moveDown'), () => onMove(e.id, 1), isLast)}
        {iconBtn('close', t('programs.days.removeExercise'), () => onRemove(e.id))}
      </View>
      <AppText variant="muted">
        {t(`muscles.${e.primaryMuscle}`)} · {t(`equipment.${e.equipment}`)}
      </AppText>

      <View style={styles.stepRow}>
        <MiniStepper
          label={t('programs.days.sets')}
          value={String(e.targetSets)}
          onDecrease={() => onUpdate(e.id, { targetSets: e.targetSets - 1 })}
          onIncrease={() => onUpdate(e.id, { targetSets: e.targetSets + 1 })}
          canDecrease={e.targetSets > PLAN_SETS_MIN}
          canIncrease={e.targetSets < PLAN_SETS_MAX}
          a11y={a11y}
        />
        <MiniStepper
          label={t('programs.days.rest')}
          value={formatDuration(rest * 1000)}
          onDecrease={() => onUpdate(e.id, { restSeconds: rest - PLAN_REST_STEP })}
          onIncrease={() => onUpdate(e.id, { restSeconds: rest + PLAN_REST_STEP })}
          canDecrease={rest > PLAN_REST_MIN}
          canIncrease={rest < PLAN_REST_MAX}
          a11y={a11y}
        />
      </View>
      <View style={styles.stepRow}>
        <MiniStepper
          label={t('programs.days.repMin')}
          value={String(e.repMin ?? '–')}
          onDecrease={() => onUpdate(e.id, { repMin: (e.repMin ?? 8) - 1 })}
          onIncrease={() => onUpdate(e.id, { repMin: (e.repMin ?? 8) + 1 })}
          canDecrease={(e.repMin ?? 2) > 1}
          canIncrease={(e.repMin ?? 0) < MAX_REPS}
          a11y={a11y}
        />
        <MiniStepper
          label={t('programs.days.repMax')}
          value={String(e.repMax ?? '–')}
          onDecrease={() => onUpdate(e.id, { repMax: (e.repMax ?? 12) - 1 })}
          onIncrease={() => onUpdate(e.id, { repMax: (e.repMax ?? 12) + 1 })}
          canDecrease={(e.repMax ?? 2) > 1}
          canIncrease={(e.repMax ?? 0) < MAX_REPS}
          a11y={a11y}
        />
      </View>

      <BlurField
        label={`${t('programs.days.targetWeight')} · ${unit}`}
        value={e.targetWeightKg === null ? '' : formatWeightValue(e.targetWeightKg, unit)}
        placeholder={t('programs.days.noTarget')}
        keyboardType="decimal-pad"
        onSave={saveWeight}
      />
      <BlurField
        label={t('programs.days.exerciseNotes')}
        value={e.notes ?? ''}
        placeholder={t('programs.days.notesPlaceholder')}
        maxLength={1000}
        onSave={(text) => onUpdate(e.id, { notes: text.trim() || null })}
      />
    </Card>
  );
});

function DayHeader({
  day,
  onUpdate,
}: {
  day: ProgramDay;
  onUpdate: (patch: Partial<Pick<ProgramDay, 'name' | 'isRest' | 'notes'>>) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [nameError, setNameError] = useState(false);
  const hasExercises = day.exercises.length > 0;
  return (
    <Card>
      <BlurField
        label={t('programs.days.name')}
        value={day.name}
        maxLength={NAME_MAX}
        error={nameError ? t('programs.form.errors.nameRequired') : null}
        onSave={(text) => {
          const name = text.trim().replace(/\s+/g, ' ');
          if (!name) {
            setNameError(true);
            return;
          }
          setNameError(false);
          onUpdate({ name });
        }}
      />
      <View style={styles.wrapRow}>
        <Chip
          icon="moon"
          label={t('programs.days.restToggle')}
          selected={day.isRest}
          onPress={() => {
            if (!day.isRest && hasExercises) return;
            onUpdate({ isRest: !day.isRest });
          }}
        />
      </View>
      {!day.isRest && hasExercises ? (
        <AppText variant="muted" style={{ fontSize: 13 }}>{t('programs.days.restHasExercises')}</AppText>
      ) : null}
      <BlurField
        label={t('programs.days.notes')}
        value={day.notes ?? ''}
        placeholder={t('programs.days.notesPlaceholder')}
        multiline
        maxLength={1000}
        onSave={(text) => onUpdate({ notes: text.trim() || null })}
      />
      {day.isRest ? <AppText style={{ color: theme.textMuted }}>{t('programs.days.restInfo')}</AppText> : null}
    </Card>
  );
}

/** Start a workout from this day, then jump to the Workout tab. */
/** Time for a blurred input's onBlur (and its queued save) to run before reading the plan. */
const BLUR_SETTLE_MS = 120;

function StartDayButton({ program, day }: { program: Program; day: ProgramDay }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { state: active, startFromDay } = useActiveWorkout();
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);
  const hasActive = active.status === 'ready' && active.workout !== null;

  const onStart = async () => {
    if (starting || hasActive) return;
    setStarting(true);
    setFailed(false);
    // A field may still be focused with an unsaved value: blur it, let its save join the
    // program queue, wait for every queued edit, then start from the plan as stored.
    Keyboard.dismiss();
    await new Promise((r) => setTimeout(r, BLUR_SETTLE_MS));
    const fresh = await programWritesDrained()
      .then(() => repos.programs.get(program.id))
      .catch(() => null);
    const freshDay = fresh?.days.find((d) => d.id === day.id);
    if (await startFromDay(fresh ?? program, freshDay ?? day)) {
      router.dismissAll();
      router.navigate('/workout');
    } else {
      setFailed(true);
      setStarting(false);
    }
  };

  return (
    <View style={{ gap: 6 }}>
      <View style={styles.row}>
        <Button
          label={starting ? t('workout.starting') : t('workout.today.startThisDay')}
          size="lg"
          icon={starting ? undefined : <Icon name="play" size={18} color={theme.onPrimary} fill={theme.onPrimary} />}
          disabled={starting || hasActive}
          onPress={onStart}
        />
      </View>
      {hasActive ? <AppText variant="muted">{t('workout.today.activeExists')}</AppText> : null}
      {failed ? <ErrorText>{t('workout.startFailed')}</ErrorText> : null}
    </View>
  );
}

export default function ProgramDayScreen() {
  const { programId, dayId } = useLocalSearchParams<{ programId: string; dayId: string }>();
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { settings } = useSettings();
  const { state, reload, saveStatus, updateDay, removeDay, updateExercise, moveExercise, removeExercise } =
    useProgramEditor(programId);

  const header = <Stack.Screen options={{ title: t('programs.days.editTitle') }} />;
  if (state.status === 'loading') return <>{header}<LoadingState /></>;
  if (state.status === 'error') return <>{header}<ErrorState onRetry={reload} /></>;
  const day = state.status === 'ready' ? state.program.days.find((d) => d.id === dayId) : undefined;
  if (!day) return <>{header}<EmptyState icon="programs" title={t('programs.days.notFound')} /></>;

  const stats = dayPlanStats(day);
  const unit = settings.weightUnit;

  const confirmRemoveExercise = (exId: string) =>
    Alert.alert(t('programs.days.removeExerciseTitle'), undefined, [
      { text: t('programs.days.cancel'), style: 'cancel' },
      { text: t('programs.days.remove'), style: 'destructive', onPress: () => removeExercise(exId) },
    ]);

  const confirmDeleteDay = () =>
    Alert.alert(t('programs.days.deleteDayTitle'), t('programs.days.deleteDayBody'), [
      { text: t('programs.days.cancel'), style: 'cancel' },
      {
        text: t('programs.days.delete'),
        style: 'destructive',
        onPress: async () => {
          if (await removeDay(day.id)) router.back();
        },
      },
    ]);

  return (
    <>
      {header}
      <KeyboardAvoidingView style={[styles.fill, { backgroundColor: theme.bg }]} behavior="height">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <DayHeader day={day} onUpdate={(patch) => updateDay(day.id, patch)} />
          <SaveIndicator
            status={saveStatus}
            labels={{ saving: t('common.saving'), saved: t('common.saved'), error: t('programs.detail.actionFailed') }}
          />

          {!day.isRest && state.status === 'ready' && state.program.status === 'active' ? (
            <StartDayButton program={state.program} day={day} />
          ) : null}

          {!day.isRest ? (
            <>
              {stats.exercises > 0 ? (
                <AppText variant="muted">
                  {t('programs.days.summary', { exercises: stats.exercises, sets: stats.sets })}
                  {stats.volumeMinKg !== null && stats.volumeMaxKg !== null
                    ? ` · ${t('programs.days.plannedVolume', {
                        volume: formatPlannedVolume(stats.volumeMinKg, stats.volumeMaxKg, unit, localeTag(language)),
                      })}`
                    : ''}
                </AppText>
              ) : (
                <AppText variant="muted">{t('programs.days.noExercises')}</AppText>
              )}
              {day.exercises.map((e, i) => (
                <PlanExerciseCard
                  key={e.id}
                  e={e}
                  index={i}
                  isLast={i === day.exercises.length - 1}
                  unit={unit}
                  onUpdate={updateExercise}
                  onMove={(id, dir) => moveExercise(day.id, id, dir)}
                  onRemove={confirmRemoveExercise}
                />
              ))}
              <View style={styles.row}>
                <Button
                  label={t('programs.days.addExercises')}
                  icon={<Icon name="plus" size={20} color={theme.onPrimary} strokeWidth={2.4} />}
                  onPress={() =>
                    router.push({ pathname: '/session/add-exercises', params: { programId: day.programId, dayId: day.id } })
                  }
                />
              </View>
              {stats.volumeMinKg !== null ? (
                <AppText variant="muted" style={{ fontSize: 13 }}>{t('programs.days.plannedVolumeHint')}</AppText>
              ) : null}
            </>
          ) : null}

          <View style={[styles.row, { marginTop: 16 }]}>
            <Button label={t('programs.days.deleteDay')} variant="secondary" onPress={confirmDeleteDay} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 8, gap: 10, paddingBottom: 40 },
  row: { flexDirection: 'row' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  stepRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  icon: { width: 36, height: 36, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
