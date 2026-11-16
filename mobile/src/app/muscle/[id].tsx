import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isMuscle } from '@/domain/catalog';
import { weekStartFor } from '@/domain/dashboard';
import { exerciseName } from '@/domain/exerciseSearch';
import { MUSCLE_RANGES, muscleDetail, musclePeriod, perWeek, type MuscleRange } from '@/domain/muscles';
import { isoToMs } from '@/domain/program';
import { formatShortDate, localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useCompletedWorkouts } from '@/state/useCompletedWorkouts';
import { AppText } from '@/ui/AppText';
import { IconLabel } from '@/ui/IconLabel';
import { BarChart } from '@/ui/BarChart';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { useTheme } from '@/ui/theme';

const isRange = (v: unknown): v is MuscleRange => MUSCLE_RANGES.includes(v as MuscleRange);

export default function MuscleDetailScreen() {
  const params = useLocalSearchParams<{ id: string; range?: string }>();
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const locale = localeTag(language);
  const { workouts, error, now, reload } = useCompletedWorkouts();
  const [range, setRange] = useState<MuscleRange>(isRange(params.range) ? params.range : '30d');
  // Remembered by week start date, so a new week after a reload doesn't shift the selection.
  const [selectedFrom, setSelectedFrom] = useState<string | null>(null);
  const muscle = isMuscle(params.id) ? params.id : null;
  const header = <Stack.Screen options={{ title: muscle ? t(`muscles.${muscle}`) : t('muscleStats.screenTitle') }} />;

  if (!muscle) return <>{header}<EmptyState icon="help" title={t('muscleStats.notFound')} body="" /></>;
  if (error && !workouts) return <>{header}<ErrorState onRetry={reload} /></>;
  if (!workouts) return <>{header}<LoadingState /></>;

  const { period, weeks } = musclePeriod(range, now);
  const d = muscleDetail(workouts, muscle, period, now, weekStartFor(language));
  const num = (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(v);
  const found = d.weekly.findIndex((w) => w.from === selectedFrom);
  const selected = found >= 0 ? found : d.weekly.length - 1;
  const setSelected = (i: number) => setSelectedFrom(d.weekly[i]?.from ?? null);
  const week = d.weekly[selected];
  const r = d.row;

  return (
    <>
      {header}
      <Screen scroll>
        <View style={styles.wrap}>
          {MUSCLE_RANGES.map((x) => (
            <Chip key={x} label={t(`muscleStats.ranges.${x}`)} selected={x === range} onPress={() => setRange(x)} />
          ))}
        </View>

        <Card>
          <IconLabel icon="body" variant="heading">{t('muscleStats.summaryTitle')}</IconLabel>
          {r.estimated === 0 ? (
            <AppText variant="muted">{t('muscleStats.notTrainedInRange')}</AppText>
          ) : (
            <>
              <AppText>
                <AppText style={{ fontWeight: '700' }}>≈ {num(r.estimated)}</AppText> {t('muscleStats.estimatedSets')}
              </AppText>
              <AppText variant="muted">{t('muscleStats.primaryLine', { count: r.primarySets })}</AppText>
              <AppText variant="muted">{t('muscleStats.secondaryLine', { count: r.secondarySets })}</AppText>
              <AppText variant="muted">{t('muscleStats.perWeekLine', { value: num(perWeek(r.estimated, weeks)) })}</AppText>
              <AppText variant="muted">{t('muscleStats.workoutsLine', { count: r.workouts })}</AppText>
            </>
          )}
        </Card>

        <Card>
          <IconLabel icon="calendar" variant="heading">{t('muscleStats.weeklyTitle')}</IconLabel>
          <BarChart
            bars={d.weekly.map((w) => ({ value: w.estimated, partial: w.isCurrent }))}
            formatY={(v) => num(Math.round(v * 10) / 10)}
            firstLabel={formatShortDate(isoToMs(d.weekly[0].from), language)}
            lastLabel={formatShortDate(isoToMs(d.weekly[d.weekly.length - 1].from), language)}
            selected={selected}
            onSelect={setSelected}
          />
          {week ? (
            <AppText style={{ fontWeight: '700' }}>
              {t('muscleStats.weekOf', { date: formatShortDate(isoToMs(week.from), language) })}: ≈ {num(week.estimated)}
              {week.isCurrent ? ` ${t('analytics.unfinished')}` : ''}
            </AppText>
          ) : null}
        </Card>

        <Card>
          <IconLabel icon="dumbbell" variant="heading">{t('muscleStats.exercisesTitle')}</IconLabel>
          {d.exercises.length === 0 ? <AppText variant="muted">{t('muscleStats.noExercises')}</AppText> : null}
          {d.exercises.map((e) => (
            <Pressable
              key={e.exerciseId}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.exerciseId } })}
              style={({ pressed }) => [styles.exRow, { borderColor: theme.border, opacity: pressed ? 0.6 : 1 }]}
            >
              <AppText>{exerciseName(e, language)}</AppText>
              <AppText variant="muted" style={styles.small}>
                {e.primarySets > 0 ? t('muscleStats.asPrimary', { count: e.primarySets }) : ''}
                {e.primarySets > 0 && e.secondarySets > 0 ? ' · ' : ''}
                {e.secondarySets > 0 ? t('muscleStats.asSecondary', { count: e.secondarySets }) : ''}
              </AppText>
            </Pressable>
          ))}
        </Card>

        <AppText variant="muted" style={styles.small}>{t('muscleStats.estimateNote')}</AppText>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  small: { fontSize: 13 },
  exRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8, gap: 2, minHeight: 48, justifyContent: 'center' },
});
