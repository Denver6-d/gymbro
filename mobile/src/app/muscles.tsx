import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Muscle } from '@/domain/catalog';
import {
  heatLevel,
  MUSCLE_RANGES,
  muscleBreakdown,
  musclePeriod,
  perWeek,
  SECONDARY_WEIGHT,
  type MuscleRange,
  type MuscleRow,
} from '@/domain/muscles';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useCompletedWorkouts } from '@/state/useCompletedWorkouts';
import { AppText } from '@/ui/AppText';
import { IconLabel } from '@/ui/IconLabel';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { MuscleMap } from '@/ui/MuscleMap';
import { Chip } from '@/ui/Chip';
import { Screen } from '@/ui/Screen';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { useTheme } from '@/ui/theme';

/** Horizontal bar: solid = primary sets, faded = secondary sets × ½ (follows reading direction). */
function SplitBar({ row, max }: { row: MuscleRow; max: number }) {
  const theme = useTheme();
  const primary = max > 0 ? (row.primarySets / max) * 100 : 0;
  const secondary = max > 0 ? ((row.secondarySets * SECONDARY_WEIGHT) / max) * 100 : 0;
  return (
    <View style={[styles.track, { backgroundColor: theme.border }]}>
      {primary > 0 ? <View style={{ width: `${primary}%`, backgroundColor: theme.primary }} /> : null}
      {secondary > 0 ? (
        <View style={{ width: `${secondary}%`, backgroundColor: theme.primary, opacity: 0.4, marginStart: primary > 0 ? 2 : 0 }} />
      ) : null}
    </View>
  );
}

export default function MusclesScreen() {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const locale = localeTag(language);
  const { workouts, error, now, reload } = useCompletedWorkouts();
  const [range, setRange] = useState<MuscleRange>('30d');
  const [pickedMuscle, setPicked] = useState<Muscle | null>(null);
  const { period, weeks } = musclePeriod(range, now);
  const rows = workouts ? muscleBreakdown(workouts, period) : [];
  const picked = rows.find((r) => r.muscle === pickedMuscle) ?? null;
  const header = <Stack.Screen options={{ title: t('muscleStats.screenTitle') }} />;

  if (error && !workouts) return <>{header}<ErrorState onRetry={reload} /></>;
  if (!workouts) return <>{header}<LoadingState /></>;

  const trained = rows.filter((r) => r.estimated > 0);
  const untrained = rows.filter((r) => r.estimated === 0);
  const max = trained.length ? trained[0].estimated : 0;
  const num = (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(v);
  const open = (m: string) => router.push({ pathname: '/muscle/[id]', params: { id: m, range } });

  return (
    <>
      {header}
      <Screen scroll>
        <View style={styles.wrap}>
          {MUSCLE_RANGES.map((r) => (
            <Chip key={r} label={t(`muscleStats.ranges.${r}`)} selected={r === range} onPress={() => setRange(r)} />
          ))}
        </View>

        <Card>
          <IconLabel icon="body" variant="heading">{t('muscleStats.mapTitle')}</IconLabel>
          <MuscleMap
            levels={Object.fromEntries(rows.map((r) => [r.muscle, heatLevel(r.estimated, max)]))}
            selected={picked?.muscle ?? null}
            onSelect={(m) => setPicked(m === picked?.muscle ? null : m)}
          />
          {picked ? (
            <View style={[styles.picked, { borderColor: theme.border }]}>
              <AppText variant="heading">{t(`muscles.${picked.muscle}`)}</AppText>
              {picked.estimated > 0 ? (
                <AppText variant="muted">
                  ≈ {num(picked.estimated)} {t('muscleStats.estimatedSets')} ·{' '}
                  {t('muscleStats.rowDetail', {
                    primary: picked.primarySets,
                    secondary: picked.secondarySets,
                    perWeek: num(perWeek(picked.estimated, weeks)),
                    workouts: picked.workouts,
                  })}
                </AppText>
              ) : (
                <AppText variant="muted">{t('muscleStats.notTrainedInRange')}</AppText>
              )}
              <View style={styles.wrap}>
                <Button label={t('muscleStats.openDetail')} variant="secondary" onPress={() => open(picked.muscle)} />
              </View>
            </View>
          ) : (
            <AppText variant="muted" style={styles.small}>{t('muscleStats.mapHint')}</AppText>
          )}
        </Card>

        <Card>
          <IconLabel icon="chart" variant="heading">{t('muscleStats.distributionTitle')}</IconLabel>
          <View style={styles.legend}>
            <View style={[styles.swatch, { backgroundColor: theme.primary }]} />
            <AppText variant="muted" style={styles.small}>{t('muscleStats.legendPrimary')}</AppText>
            <View style={[styles.swatch, { backgroundColor: theme.primary, opacity: 0.4 }]} />
            <AppText variant="muted" style={styles.small}>{t('muscleStats.legendSecondary')}</AppText>
          </View>
          {trained.length === 0 ? <AppText variant="muted">{t('muscleStats.noneInRange')}</AppText> : null}
          {trained.map((r) => (
            <Pressable
              key={r.muscle}
              accessibilityRole="button"
              onPress={() => open(r.muscle)}
              style={({ pressed }) => [styles.row, { borderColor: theme.border, opacity: pressed ? 0.6 : 1 }]}
            >
              <View style={styles.rowHead}>
                <AppText style={styles.name}>{t(`muscles.${r.muscle}`)}</AppText>
                <AppText style={{ fontWeight: '700' }}>≈ {num(r.estimated)}</AppText>
                <AppText variant="muted" style={styles.small}>{r.share}%</AppText>
              </View>
              <SplitBar row={r} max={max} />
              <AppText variant="muted" style={styles.small}>
                {t('muscleStats.rowDetail', {
                  primary: r.primarySets,
                  secondary: r.secondarySets,
                  perWeek: num(perWeek(r.estimated, weeks)),
                  workouts: r.workouts,
                })}
              </AppText>
            </Pressable>
          ))}
          {untrained.length > 0 && trained.length > 0 ? (
            <>
              <AppText variant="muted">{t('muscleStats.untrainedTitle')}</AppText>
              <View style={styles.wrap}>
                {untrained.map((r) => (
                  <Chip key={r.muscle} label={t(`muscles.${r.muscle}`)} selected={false} onPress={() => open(r.muscle)} />
                ))}
              </View>
            </>
          ) : null}
          <AppText variant="muted" style={styles.small}>{t('muscleStats.estimateNote')}</AppText>
          <AppText variant="muted" style={styles.small}>{t('muscleStats.noVerdictNote')}</AppText>
        </Card>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  swatch: { width: 14, height: 14, borderRadius: 3 },
  small: { fontSize: 13 },
  row: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, gap: 6, minHeight: 48 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { flex: 1, fontWeight: '600' },
  picked: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, gap: 6 },
  track: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden' },
});
