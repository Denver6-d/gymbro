import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { SetPatch, WeightUnit, Workout, WorkoutExercise, WorkoutSet } from '@/data';
import { NAME_MAX } from '@/domain/customExercise';
import { exerciseName } from '@/domain/exerciseSearch';
import { formatRepRange } from '@/domain/programPlan';
import { formatWeightValue, setLabels } from '@/domain/sets';
import { formatVolume } from '@/domain/units';
import { setsVolumeKg } from '@/domain/volume';
import { formatLongDate, formatTime, localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useSettings } from '@/state/SettingsContext';
import { useWorkoutDetail } from '@/state/useWorkoutHistory';
import { AppText } from '@/ui/AppText';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Icon } from '@/ui/Icon';
import { IconLabel } from '@/ui/IconLabel';
import { SaveIndicator } from '@/ui/SaveIndicator';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';
import { SetRow } from '@/ui/workout/SetRow';
import { WorkoutStats } from '@/ui/workout/WorkoutStats';

function SetLine({ set, label, unit }: { set: WorkoutSet; label: string; unit: WeightUnit }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const weight = set.weightKg === null ? '–' : formatWeightValue(set.weightKg, unit);
  return (
    <View style={[styles.setLine, { borderTopColor: theme.border, opacity: set.isCompleted ? 1 : 0.55 }]}>
      <View style={[styles.badge, { borderColor: theme.border }]}>
        <AppText style={{ fontWeight: '700' }}>{label}</AppText>
      </View>
      <AppText style={{ flex: 1 }}>
        {weight} {unit} × {set.reps ?? '–'}
      </AppText>
      {set.isCompleted ? (
        <View accessible accessibilityLabel={t('history.completed')}>
          <Icon name="check" size={20} strokeWidth={2.6} color={theme.success} />
        </View>
      ) : (
        <AppText style={{ color: theme.textMuted }}>{t('history.notCompleted')}</AppText>
      )}
    </View>
  );
}

type BlockProps = {
  we: WorkoutExercise;
  index: number;
  unit: WeightUnit;
  editing: boolean;
  onUpdate: (setId: string, patch: SetPatch) => void;
  onDelete: (setId: string) => void;
};

function ExerciseBlock({ we, index, unit, editing, onUpdate, onDelete }: BlockProps) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const labels = setLabels(we.sets);
  return (
    <Card compact>
      {/* Names come from the snapshot taken during the workout, so deleted/renamed exercises still read correctly. */}
      <AppText variant="heading">
        {index + 1}. {exerciseName(we, language)}
      </AppText>
      <AppText variant="muted">
        {t(`muscles.${we.primaryMuscle}`)} · {t(`equipment.${we.equipment}`)}
      </AppText>
      {we.targetSets !== null ? (
        // The plan as it was when this workout started (snapshot), next to what was actually done.
        <AppText variant="muted">
          {t('workout.target', { sets: we.targetSets, reps: formatRepRange(we.repMin, we.repMax) || '–' })}
          {we.targetWeightKg !== null
            ? t('workout.targetWeight', { weight: `${formatWeightValue(we.targetWeightKg, unit)} ${unit}` })
            : ''}
          {'  ·  '}
          {t('workout.setsProgress', {
            done: we.sets.filter((s) => s.isCompleted && s.setType !== 'warmup').length,
            planned: we.targetSets,
          })}
        </AppText>
      ) : null}
      {we.sets.length === 0 ? (
        <AppText variant="muted">{t('history.noSets')}</AppText>
      ) : (
        <View>
          {we.sets.map((s, i) =>
            editing ? (
              <SetRow key={s.id} set={s} label={labels[i]} previous={null} unit={unit} onUpdate={onUpdate} onDelete={onDelete} />
            ) : (
              <SetLine key={s.id} set={s} label={labels[i]} unit={unit} />
            ),
          )}
        </View>
      )}
      <AppText variant="muted" style={{ fontSize: 13 }}>
        {t('history.exerciseVolume', { volume: formatVolume(setsVolumeKg(we.sets), unit, localeTag(language)) })}
      </AppText>
    </Card>
  );
}

/** Name + notes fields; each saves when it loses focus. */
function DetailsEditor({ workout, onSave }: { workout: Workout; onSave: (name: string, notes: string | null) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(workout.name);
  const [notes, setNotes] = useState(workout.notes ?? '');
  const [nameError, setNameError] = useState(false);

  const commit = () => {
    const trimmed = name.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX);
    if (!trimmed) return setNameError(true); // keep the saved name; show why
    setNameError(false);
    const n = notes.trim() || null;
    if (trimmed !== workout.name || n !== workout.notes) onSave(trimmed, n);
  };

  // Leaving edit mode removes these fields without a blur: save what was typed then too.
  const commitRef = useRef(commit);
  commitRef.current = commit;
  useEffect(() => () => commitRef.current(), []);

  return (
    <>
      <TextField
        label={t('workout.summary.name')}
        value={name}
        onChangeText={setName}
        onBlur={commit}
        maxLength={NAME_MAX}
        error={nameError ? t('workout.summary.nameRequired') : null}
      />
      <TextField
        label={t('workout.summary.notes')}
        placeholder={t('workout.summary.notesPlaceholder')}
        value={notes}
        onChangeText={setNotes}
        onBlur={commit}
        maxLength={1000}
        multiline
      />
    </>
  );
}

export default function WorkoutDetailScreen() {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { settings } = useSettings();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, reload, saveStatus, isLastCompleted, updateSet, deleteSet, updateDetails, deleteWorkout } =
    useWorkoutDetail(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);

  const blockLast = useCallback(
    () => Alert.alert(t('history.lastCompletedTitle'), t('history.lastCompletedBody'), [{ text: t('history.ok') }]),
    [t],
  );

  const onUpdate = useCallback(
    (setId: string, patch: SetPatch) => {
      if (patch.isCompleted === false && isLastCompleted(setId)) return blockLast();
      updateSet(setId, patch);
    },
    [isLastCompleted, blockLast, updateSet],
  );

  const onDelete = useCallback(
    (setId: string) => {
      if (isLastCompleted(setId)) return blockLast();
      Alert.alert(t('history.deleteSetTitle'), undefined, [
        { text: t('history.cancel'), style: 'cancel' },
        { text: t('history.delete'), style: 'destructive', onPress: () => deleteSet(setId) },
      ]);
    },
    [isLastCompleted, blockLast, deleteSet, t],
  );

  const header = <Stack.Screen options={{ title: t('history.detailTitle') }} />;
  if (state.status === 'loading') return <>{header}<LoadingState /></>;
  if (state.status === 'error') return <>{header}<ErrorState onRetry={reload} /></>;
  if (state.status === 'notFound')
    return <>{header}<EmptyState icon="calendar" title={t('history.notFoundTitle')} body={t('history.notFoundBody')} /></>;

  const { workout: w, summary } = state.item;
  const end = w.endedAt ?? w.startedAt;

  const confirmDeleteWorkout = () =>
    Alert.alert(t('history.deleteTitle'), t('history.deleteBody'), [
      { text: t('history.cancel'), style: 'cancel' },
      {
        text: t('history.delete'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          setDeleteFailed(false);
          if (await deleteWorkout()) router.back();
          else {
            setDeleteFailed(true);
            setDeleting(false);
          }
        },
      },
    ]);

  return (
    <>
      {header}
      <KeyboardAvoidingView style={[styles.fill, { backgroundColor: theme.bg }]} behavior="height">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card>
            {editing ? (
              <DetailsEditor workout={w} onSave={updateDetails} />
            ) : (
              <AppText variant="title">{w.name}</AppText>
            )}
            {w.programName ? (
              <IconLabel icon="programs" color={theme.primaryText}>
                {t('workout.programLine', { program: w.programName, day: w.programDayName ?? '' })}
              </IconLabel>
            ) : null}
            <AppText>{formatLongDate(w.startedAt, language)}</AppText>
            <AppText variant="muted">
              {t('history.startEnd', { start: formatTime(w.startedAt, language), end: formatTime(end, language) })}
            </AppText>
            <View style={styles.row}>
              <Button
                label={editing ? t('history.doneEditing') : t('history.edit')}
                variant={editing ? 'primary' : 'secondary'}
                icon={<Icon name={editing ? 'check' : 'edit'} size={18} color={editing ? theme.onPrimary : theme.text} />}
                onPress={() => {
                  Keyboard.dismiss(); // blur first so the focused field saves normally
                  setEditing((e) => !e);
                }}
              />
            </View>
            {editing ? <AppText variant="muted" style={{ fontSize: 13 }}>{t('history.editHint')}</AppText> : null}
            <SaveIndicator
              status={saveStatus}
              labels={{ saving: t('workout.saving'), saved: t('workout.saved'), error: t('workout.saveError') }}
            />
            <WorkoutStats s={summary} />
          </Card>

          {!editing && w.notes ? (
            <Card>
              <IconLabel icon="edit" variant="heading">{t('history.notes')}</IconLabel>
              <AppText>{w.notes}</AppText>
            </Card>
          ) : null}

          {w.exercises.map((we, i) => (
            <ExerciseBlock
              key={we.id}
              we={we}
              index={i}
              unit={settings.weightUnit}
              editing={editing}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))}

          <AppText variant="muted" style={{ fontSize: 13 }}>{t('history.typesHint')}</AppText>

          <View style={[styles.row, styles.deleteRow]}>
            <Button label={t('history.deleteWorkout')} variant="secondary" disabled={deleting} onPress={confirmDeleteWorkout} />
          </View>
          {deleteFailed ? <ErrorText>{t('history.deleteFailed')}</ErrorText> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 8, gap: 10, paddingBottom: 40 },
  row: { flexDirection: 'row' },
  deleteRow: { marginTop: 16 },
  setLine: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, borderTopWidth: StyleSheet.hairlineWidth },
  badge: { minWidth: 36, height: 28, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
});
