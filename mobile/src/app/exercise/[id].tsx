import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { repos } from '@/data';
import { exerciseName } from '@/domain/exerciseSearch';
import { formatWeightValue } from '@/domain/sets';
import { formatLongDate, formatShortDate } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useSettings } from '@/state/SettingsContext';
import { useExercise } from '@/state/useExercise';
import { useExerciseStats } from '@/state/useWorkoutHistory';
import { AppText } from '@/ui/AppText';
import { IconLabel } from '@/ui/IconLabel';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ProgressCard } from '@/ui/ProgressCard';
import { RecordsCard } from '@/ui/RecordsCard';
import { EmptyState } from '@/ui/EmptyState';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { StatNumber } from '@/ui/StatNumber';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { useTheme } from '@/ui/theme';

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <AppText variant="muted">{label}</AppText>
      <AppText>{value}</AppText>
    </View>
  );
}

function Tile({ label, value, note, accent }: { label: string; value: string; note?: string; accent?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
      <StatNumber size="md" label={label} value={value} accent={accent} />
      {note ? <AppText variant="muted" style={{ fontSize: 13 }}>{note}</AppText> : null}
    </View>
  );
}

function ExerciseStatsCard({ exerciseId }: { exerciseId: string }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { settings } = useSettings();
  const unit = settings.weightUnit;
  const { state, reload } = useExerciseStats(exerciseId);

  let body;
  if (state.status === 'loading') body = <ActivityIndicator color={theme.primary} />;
  else if (state.status === 'error')
    body = (
      <>
        <ErrorText>{t('common.errorTitle')}</ErrorText>
        <View style={styles.row}>
          <Button label={t('common.retry')} variant="secondary" onPress={reload} />
        </View>
      </>
    );
  else if (state.stats.sessions === 0) body = <AppText variant="muted">{t('exercise.statsEmpty')}</AppText>;
  else {
    const { stats, sessions } = state;
    const w = (kg: number) => `${formatWeightValue(kg, unit)} ${unit}`;
    body = (
      <>
        <Field
          label={t('exercise.lastPerformed')}
          value={stats.lastPerformedAt ? formatLongDate(stats.lastPerformedAt, language) : '–'}
        />
        <View style={styles.tiles}>
          <Tile label={t('exercise.sessions')} value={String(stats.sessions)} />
          <Tile
            label={t('exercise.bestWeight')}
            value={stats.bestWeight ? w(stats.bestWeight.weightKg) : '–'}
            note={stats.bestWeight ? `× ${stats.bestWeight.reps}` : undefined}
            accent
          />
          <Tile
            label={t('exercise.bestReps')}
            value={stats.bestReps ? String(stats.bestReps.reps) : '–'}
            note={stats.bestReps ? `× ${w(stats.bestReps.weightKg)}` : undefined}
          />
        </View>
        <AppText variant="muted" style={{ fontSize: 13 }}>{t('exercise.statsHint')}</AppText>
        <IconLabel icon="history" variant="heading">{t('exercise.recent')}</IconLabel>
        {sessions.slice(0, 5).map((s) => {
          return (
            <Pressable
              key={s.workoutId}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/history/[id]', params: { id: s.workoutId } })}
              style={({ pressed }) => [styles.session, { borderColor: theme.border, opacity: pressed ? 0.6 : 1 }]}
            >
              <AppText>
                {formatShortDate(s.startedAt, language)} · {s.workoutName}
              </AppText>
              <AppText variant="muted" style={{ fontSize: 13 }}>
                {s.sets
                  .map((x) => `${x.setType === 'warmup' ? 'W ' : ''}${x.weightKg === null ? '–' : formatWeightValue(x.weightKg, unit)}×${x.reps ?? '–'}`)
                  .join(' · ')}{' '}
                {unit}
              </AppText>
            </Pressable>
          );
        })}
      </>
    );
  }

  return (
    <>
      <Card>
        <IconLabel icon="chart" variant="heading">{t('exercise.statsTitle')}</IconLabel>
        {body}
      </Card>
      {state.status === 'ready' && state.stats.sessions > 0 ? (
        <>
          <ProgressCard sessions={state.sessions} unit={unit} />
          <RecordsCard records={state.records} unit={unit} exerciseId={exerciseId} />
        </>
      ) : null}
    </>
  );
}

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { state, reload, toggleFavorite, favoriteError } = useExercise(id);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  const title =
    state.status === 'ready'
      ? exerciseName(state.exercise, language)
      : state.status === 'deleted'
        ? exerciseName(state, language)
        : t('exercise.detailsTitle');
  const header = <Stack.Screen options={{ title }} />;

  if (state.status === 'loading') return <>{header}<LoadingState /></>;
  if (state.status === 'error') return <>{header}<ErrorState onRetry={reload} /></>;
  if (state.status === 'notFound') {
    return <>{header}<EmptyState icon="help" title={t('exercise.notFoundTitle')} body={t('exercise.notFoundBody')} /></>;
  }
  if (state.status === 'deleted') {
    // Deleted from the library, but its workouts keep it (SPEC §8.3): history stays reachable.
    return (
      <>
        {header}
        <Screen scroll>
          <Card>
            <AppText variant="title">{exerciseName(state, language)}</AppText>
            <AppText variant="muted">{t('exercise.deletedNote')}</AppText>
          </Card>
          {id ? <ExerciseStatsCard exerciseId={id} /> : null}
        </Screen>
      </>
    );
  }

  const e = state.exercise;
  const description = language === 'ar' ? e.descriptionAr : e.descriptionEn;

  const confirmDelete = () => {
    Alert.alert(t('exercise.deleteTitle'), t('exercise.deleteBody'), [
      { text: t('exercise.cancel'), style: 'cancel' },
      {
        text: t('exercise.delete'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          setDeleteError(false);
          try {
            await repos.exercises.deleteCustom(e.id);
            router.back();
          } catch (err) {
            console.warn('Delete failed', err);
            setDeleteError(true);
            setDeleting(false);
          }
        },
      },
    ]);
  };

  return (
    <>
      {header}
      <Screen scroll>
        <Card>
          <AppText variant="title">{exerciseName(e, language)}</AppText>
          {e.isCustom ? (
            <AppText variant="muted" style={{ color: theme.primaryText }}>
              {t('exercise.customBadge')}
            </AppText>
          ) : null}
          <View style={styles.row}>
            <Button
              label={e.isFavorite ? t('exercise.favorite') : t('exercise.notFavorite')}
              variant="secondary"
              selected={e.isFavorite}
              icon={
                <Icon
                  name="star"
                  size={20}
                  color={e.isFavorite ? theme.primary : theme.text}
                  fill={e.isFavorite ? theme.primary : undefined}
                />
              }
              onPress={toggleFavorite}
            />
          </View>
          {favoriteError ? <ErrorText>{t('library.favoriteError')}</ErrorText> : null}
        </Card>

        <Card>
          <Field label={t('exercise.primaryMuscle')} value={t(`muscles.${e.primaryMuscle}`)} />
          <Field
            label={t('exercise.secondaryMuscles')}
            value={e.secondaryMuscles.length ? e.secondaryMuscles.map((m) => t(`muscles.${m}`)).join(language === 'ar' ? '، ' : ', ') : t('exercise.none')}
          />
          <Field label={t('exercise.equipment')} value={t(`equipment.${e.equipment}`)} />
          <Field label={t('exercise.movement')} value={t(`movement.${e.movement}`)} />
          <Field label={t('exercise.difficulty')} value={t(`difficulty.${e.difficulty}`)} />
        </Card>

        {description ? (
          <Card>
            <IconLabel icon="info" variant="heading">{t('exercise.description')}</IconLabel>
            <AppText>{description}</AppText>
          </Card>
        ) : null}

        {e.notes ? (
          <Card>
            <IconLabel icon="edit" variant="heading">{t('exercise.notes')}</IconLabel>
            <AppText>{e.notes}</AppText>
          </Card>
        ) : null}

        <ExerciseStatsCard exerciseId={e.id} />

        {e.isCustom ? (
          <>
            <View style={styles.row}>
              <Button
                label={t('exercise.edit')}
                variant="secondary"
                icon={<Icon name="edit" size={18} color={theme.text} />}
                onPress={() => router.push({ pathname: '/exercise/form', params: { id: e.id } })}
              />
              <Button
                label={t('exercise.delete')}
                variant="danger"
                icon={<Icon name="trash" size={18} color={theme.danger} />}
                disabled={deleting}
                onPress={confirmDelete}
              />
            </View>
            {deleteError ? <ErrorText>{t('exercise.deleteFailed')}</ErrorText> : null}
          </>
        ) : (
          <AppText variant="muted">{t('exercise.defaultReadOnly')}</AppText>
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  field: { gap: 2 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 10, gap: 2 },
  session: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8, gap: 2, minHeight: 48, justifyContent: 'center' },
});
