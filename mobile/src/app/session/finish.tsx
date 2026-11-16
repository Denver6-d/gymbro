import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, Vibration, View } from 'react-native';
import { repos } from '@/data';
import { weekActivity, weekStartFor } from '@/domain/dashboard';
import { goalJustReached } from '@/domain/notifications';
import { Stack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { NAME_MAX } from '@/domain/customExercise';
import { summarizeWorkout, type WorkoutSummary } from '@/domain/volume';
import { exerciseName } from '@/domain/exerciseSearch';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useActiveWorkout } from '@/state/ActiveWorkoutContext';
import { useSettings } from '@/state/SettingsContext';
import { NewRecordsList, type NamedRecords } from '@/ui/workout/NewRecordsList';
import { AppText } from '@/ui/AppText';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Icon } from '@/ui/Icon';
import { IconLabel } from '@/ui/IconLabel';
import { LoadingState } from '@/ui/StatusViews';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';
import { WorkoutStats } from '@/ui/workout/WorkoutStats';

const RECORDS_WAIT_MS = 3000;

export default function FinishWorkoutScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { state, finish, discard, newRecords, recordsReady } = useActiveWorkout();
  // The summary must list this workout's records, which need the record history (loaded right
  // after exercises are added). Saving waits for it — at most a few seconds, never forever.
  const [waitedOut, setWaitedOut] = useState(false);
  useEffect(() => {
    if (recordsReady) return;
    const timer = setTimeout(() => setWaitedOut(true), RECORDS_WAIT_MS);
    return () => clearTimeout(timer);
  }, [recordsReady]);
  const recordsPending = !recordsReady && !waitedOut;
  const { settings } = useSettings();
  const { language } = useAppLocale();
  const workout = state.status === 'ready' ? state.workout : null;
  const [savedRecords, setSavedRecords] = useState<NamedRecords>([]);
  const records: NamedRecords = workout
    ? Object.entries(newRecords).map(([exerciseId, events]) => {
        const we = workout.exercises.find((e) => e.exerciseId === exerciseId);
        return { name: we ? exerciseName(we, language) : '', events };
      })
    : [];

  const [name, setName] = useState(workout?.name ?? '');
  const [notes, setNotes] = useState(workout?.notes ?? '');
  const [nameError, setNameError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<WorkoutSummary | null>(null);
  const [goalReached, setGoalReached] = useState<number | null>(null);

  const header = <Stack.Screen options={{ title: t('workout.summary.title') }} />;

  // Success state (shown after the workout left "active", so it uses the captured summary).
  if (saved) {
    return (
      <>
        {header}
        <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.content}>
          {/* Celebration header: big green check, then the numbers. */}
          <View style={styles.hero}>
            <View style={[styles.heroBadge, { backgroundColor: theme.success }]}>
              <Icon name="check" size={48} strokeWidth={3} color={theme.onSuccess} />
            </View>
            <AppText variant="titleLg" style={styles.center}>
              {t('workout.summary.savedTitle')}
            </AppText>
            <AppText variant="muted" style={styles.center}>
              {t('workout.summary.savedBody')}
            </AppText>
          </View>
          {goalReached !== null ? (
            <Card>
              <IconLabel icon="target" variant="heading" iconColor={theme.success} color={theme.success}>
                {t('notifications.goalReached', { count: goalReached })}
              </IconLabel>
            </Card>
          ) : null}
          {savedRecords.length > 0 ? (
            <Card accent>
              <NewRecordsList records={savedRecords} unit={settings.weightUnit} />
            </Card>
          ) : null}
          <Card>
            <WorkoutStats s={saved} />
          </Card>
          <View style={styles.row}>
            <Button
              label={t('workout.summary.done')}
              size="lg"
              icon={<Icon name="check" size={22} strokeWidth={2.6} color={theme.onPrimary} />}
              onPress={() => router.back()}
            />
          </View>
        </ScrollView>
      </>
    );
  }

  if (state.status === 'loading') return <>{header}<LoadingState /></>;
  if (!workout) return <>{header}<EmptyState icon="dumbbell" title={t('workout.picker.noActive')} /></>;

  const summary = summarizeWorkout(workout, Date.now());
  const incomplete = workout.exercises.reduce((n, we) => n + we.sets.filter((s) => !s.isCompleted).length, 0);

  // SPEC §17: finishing without any completed set → offer continue or discard, never save empty.
  if (summary.completedSets === 0) {
    const confirmDiscard = () =>
      Alert.alert(t('workout.discardTitle'), t('workout.discardBody'), [
        { text: t('workout.cancel'), style: 'cancel' },
        {
          text: t('workout.discardConfirm'),
          style: 'destructive',
          onPress: async () => {
            if (await discard()) router.back();
          },
        },
      ]);
    return (
      <>
        {header}
        <View style={[styles.fill, { backgroundColor: theme.bg }]}>
          <EmptyState icon="edit" title={t('workout.summary.emptyTitle')} body={t('workout.summary.emptyBody')} />
          <View style={styles.footerCol}>
            <View style={styles.row}>
              <Button
                label={t('workout.summary.continue')}
                size="lg"
                icon={<Icon name="play" size={18} color={theme.onPrimary} fill={theme.onPrimary} />}
                onPress={() => router.back()}
              />
            </View>
            <View style={styles.row}>
              <Button
                label={t('workout.discard')}
                variant="danger"
                icon={<Icon name="trash" size={18} color={theme.danger} />}
                onPress={confirmDiscard}
              />
            </View>
          </View>
        </View>
      </>
    );
  }

  const save = async () => {
    if (saving || recordsPending) return;
    const trimmed = name.trim().replace(/\s+/g, ' ');
    if (!trimmed) return setNameError(true);
    setNameError(false);
    setFailed(false);
    setSaving(true);
    const snapshot = summarizeWorkout(workout, Date.now());
    const recordsSnapshot = records;
    const ok = await finish(trimmed.slice(0, NAME_MAX), notes.trim() || null);
    if (ok) {
      setSavedRecords(recordsSnapshot);
      setSaved(snapshot);
      // Weekly goal: celebrate only the workout that reaches it (best effort, never blocks).
      const { goal, weeklyGoal } = settings.notifications;
      if (goal && weeklyGoal !== null) {
        repos.workouts
          .listCompleted()
          .then((ws) => {
            const n = weekActivity(ws, Date.now(), weekStartFor(language)).workouts;
            if (goalJustReached(n, weeklyGoal)) {
              setGoalReached(n);
              Vibration.vibrate([0, 60, 80, 60]);
            }
          })
          .catch(() => undefined);
      }
    }
    else {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <>
      {header}
      <KeyboardAvoidingView style={[styles.fill, { backgroundColor: theme.bg }]} behavior="height">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {records.length > 0 ? (
            <Card accent>
              <NewRecordsList records={records} unit={settings.weightUnit} />
            </Card>
          ) : null}
          <Card>
            <WorkoutStats s={summary} />
            {incomplete > 0 ? (
              <IconLabel icon="info" variant="muted" iconColor={theme.warning} iconSize={18}>
                {t('workout.summary.incompleteNote', { count: incomplete })}
              </IconLabel>
            ) : null}
          </Card>
          <TextField
            label={t('workout.summary.name')}
            value={name}
            onChangeText={setName}
            maxLength={NAME_MAX}
            error={nameError ? t('workout.summary.nameRequired') : null}
          />
          <TextField
            label={t('workout.summary.notes')}
            placeholder={t('workout.summary.notesPlaceholder')}
            value={notes}
            onChangeText={setNotes}
            maxLength={1000}
            multiline
          />
        </ScrollView>
        <View style={[styles.footer, { borderTopColor: theme.border, backgroundColor: theme.surface }]}>
          {failed ? <ErrorText>{t('workout.summary.saveFailed')}</ErrorText> : null}
          <View style={styles.row}>
            <Button label={t('workout.summary.back')} variant="secondary" size="lg" onPress={() => router.back()} disabled={saving} />
            <Button
              label={
                saving ? t('workout.summary.saving') : recordsPending ? t('workout.summary.checkingRecords') : t('workout.summary.save')
              }
              size="lg"
              icon={saving || recordsPending ? undefined : <Icon name="check" size={22} strokeWidth={2.6} color={theme.onPrimary} />}
              onPress={save}
              disabled={saving || recordsPending}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  row: { flexDirection: 'row', gap: 12 },
  footer: { padding: 12, borderTopWidth: 1, gap: 8 },
  footerCol: { padding: 16, gap: 10 },
  hero: { alignItems: 'center', gap: 8, paddingTop: 12, paddingBottom: 4 },
  heroBadge: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  center: { textAlign: 'center' },
});
