import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Language, WeightUnit, Workout } from '@/data';
import {
  COMPARE_PRESETS,
  comparePeriods,
  customComparable,
  periodDays,
  presetPeriods,
  type PeriodPair,
  validPeriod,
  volumeBuckets,
  type BucketSize,
  type ComparePreset,
  type Delta,
  type Period,
} from '@/domain/analytics';
import { weekStartFor } from '@/domain/dashboard';
import { exerciseName } from '@/domain/exerciseSearch';
import { addDays, isoToMs, todayIso } from '@/domain/program';
import { formatWeightValue } from '@/domain/sets';
import { formatVolume, kgToUnit } from '@/domain/units';
import type { VolumeOptions } from '@/domain/volume';
import { formatShortDate, localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useSettings } from '@/state/SettingsContext';
import { useCompletedWorkouts } from '@/state/useCompletedWorkouts';
import { AppText } from '@/ui/AppText';
import { IconLabel } from '@/ui/IconLabel';
import { ErrorText } from '@/ui/ErrorText';
import { BarChart } from '@/ui/BarChart';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { DateField } from '@/ui/DateField';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { useTheme } from '@/ui/theme';

type T = ReturnType<typeof useTranslation>['t'];

const BUCKETS: Record<BucketSize, number> = { week: 12, month: 12 };
const MAX_WEIGHT_ROWS = 5;

function hoursMinutes(ms: number, t: T): string {
  const totalMin = Math.round(ms / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? t('dashboard.hoursMinutes', { h, m }) : t('dashboard.minutes', { m });
}

/** Short axis labels: 950, 1.2k, 12k (Latin digits, like the rest of the numbers). */
function compactNumber(v: number): string {
  if (v >= 10_000) return `${Math.round(v / 1000)}k`;
  if (v >= 1000) return `${Math.round(v / 100) / 10}k`;
  if (v >= 10 || v === 0) return String(Math.round(v));
  return String(Math.round(v * 10) / 10); // small maxima keep a decimal so ticks don't repeat
}

const rangeText =(p: Period, lang: Language) =>
  p.from === p.to
    ? formatShortDate(isoToMs(p.from), lang)
    : `${formatShortDate(isoToMs(p.from), lang)} – ${formatShortDate(isoToMs(p.to), lang)}`;

function VolumeSection({ workouts, now, unit, opts }: { workouts: Workout[]; now: number; unit: WeightUnit; opts: VolumeOptions }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const locale = localeTag(language);
  const [size, setSize] = useState<BucketSize>('week');
  // Selection is remembered by the bucket's start date, so a reload (new week, edited data)
  // never silently points at a different period; a vanished one falls back to the latest.
  const [selectedFrom, setSelectedFrom] = useState<string | null>(null);
  const buckets = useMemo(
    () => volumeBuckets(workouts, size, BUCKETS[size], now, weekStartFor(language), opts),
    [workouts, size, now, language, opts],
  );
  const found = buckets.findIndex((x) => x.from === selectedFrom);
  const selected = found >= 0 ? found : buckets.length - 1;
  const setSelected = (i: number) => setSelectedFrom(buckets[i]?.from ?? null);
  const b = buckets[selected];
  const label = (iso: string) =>
    size === 'week'
      ? formatShortDate(isoToMs(iso), language)
      : new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' }).format(new Date(isoToMs(iso)));
  const trained = buckets.filter((x) => x.workouts > 0 && !x.isCurrent);
  const average = trained.length ? trained.reduce((s, x) => s + x.volumeKg, 0) / trained.length : null;

  return (
    <Card>
      <IconLabel icon="chart" variant="heading">{t('analytics.volumeTitle')}</IconLabel>
      <View style={styles.wrap}>
        {(['week', 'month'] as const).map((s) => (
          <Chip key={s} label={t(`analytics.by.${s}`)} selected={s === size} onPress={() => { setSize(s); setSelectedFrom(null); }} />
        ))}
      </View>
      <BarChart
        bars={buckets.map((x) => ({ value: kgToUnit(x.volumeKg, unit), partial: x.isCurrent }))}
        formatY={compactNumber}
        firstLabel={label(buckets[0].from)}
        lastLabel={label(buckets[buckets.length - 1].from)}
        selected={selected}
        onSelect={setSelected}
      />
      {b ? (
        <AppText style={{ fontWeight: '700' }}>
          {size === 'week' ? rangeText({ from: b.from, to: b.to }, language) : label(b.from)}:{' '}
          {formatVolume(b.volumeKg, unit, locale)} · {t('analytics.workoutsCount', { count: b.workouts })}
          {b.isCurrent ? ` ${t('analytics.unfinished')}` : ''}
        </AppText>
      ) : null}
      {average !== null ? (
        <AppText variant="muted">
          {t(`analytics.average.${size}`, { value: formatVolume(average, unit, locale) })}
        </AppText>
      ) : null}
      <AppText variant="muted" style={styles.note}>{t('analytics.volumeNote')}</AppText>
    </Card>
  );
}

function DeltaRow({
  label,
  d,
  format,
  showChange,
}: {
  label: string;
  d: Delta;
  format: (v: number) => string;
  /** false when the periods are not comparable: raw numbers only, no ▲/▼ or %. */
  showChange: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  // A difference that disappears once rounded for display (453.592 vs 453.6 kg) is no change.
  const same = d.diff === 0 || format(d.current) === format(d.previous);
  const arrow = same ? '＝' : d.diff > 0 ? '▲' : '▼';
  return (
    <View style={[styles.deltaRow, { borderColor: theme.border }]}>
      <AppText variant="small">{label}</AppText>
      <AppText variant="title" style={styles.deltaValue}>
        {format(d.current)}
        {'  '}
        <AppText variant="muted">{t('analytics.vs', { value: format(d.previous) })}</AppText>
      </AppText>
      {showChange ? (
        // More is shown in green; less stays neutral (a lighter week isn't an error).
        <AppText variant="label" style={{ color: !same && d.diff > 0 ? theme.success : theme.textMuted }}>
          {arrow} {same ? t('analytics.noChange') : format(Math.abs(d.diff))}
          {d.percent !== null && !same ? ` (${d.percent > 0 ? '+' : ''}${d.percent}%)` : ''}
        </AppText>
      ) : null}
    </View>
  );
}

function CompareSection({ workouts, now, unit, opts }: { workouts: Workout[]; now: number; unit: WeightUnit; opts: VolumeOptions }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const locale = localeTag(language);
  const [preset, setPreset] = useState<ComparePreset>('week');
  const today = todayIso(now);
  const [custom, setCustom] = useState<{ current: Period; previous: Period }>(() => ({
    current: { from: addDays(today, -13), to: today },
    previous: { from: addDays(today, -27), to: addDays(today, -14) },
  }));

  const check = preset === 'custom' ? customComparable(custom.current, custom.previous, today) : null;
  const periods: PeriodPair =
    preset === 'custom'
      ? { ...custom, partial: false, comparable: !!check && check.sameLength && !check.endsInFuture }
      : presetPeriods(preset, now, weekStartFor(language));
  const valid = validPeriod(periods.current) && validPeriod(periods.previous);
  // Percentages and ▲/▼ only for like-for-like periods (§14.9).
  const comparable = periods.comparable;
  // Cheap enough to compute on every render (a few hundred workouts at most).
  const c = valid ? comparePeriods(workouts, periods.current, periods.previous, opts) : null;
  const num = (v: number) => new Intl.NumberFormat(locale).format(v);
  const setPeriod = (which: 'current' | 'previous', key: 'from' | 'to', iso: string) =>
    setCustom((x) => ({ ...x, [which]: { ...x[which], [key]: iso } }));

  const empty = c !== null && c.workouts.current === 0 && c.workouts.previous === 0;

  return (
    <Card>
      <IconLabel icon="trendingUp" variant="heading">{t('analytics.compareTitle')}</IconLabel>
      <View style={styles.wrap}>
        {COMPARE_PRESETS.map((p) => (
          <Chip key={p} label={t(`analytics.presets.${p}`)} selected={p === preset} onPress={() => setPreset(p)} />
        ))}
      </View>

      {preset === 'custom' ? (
        <View style={styles.customBox}>
          <AppText style={{ fontWeight: '700' }}>{t('analytics.periodA')}</AppText>
          <DateField label={t('analytics.from')} value={custom.current.from} onChange={(v) => setPeriod('current', 'from', v)} />
          <DateField label={t('analytics.to')} value={custom.current.to} onChange={(v) => setPeriod('current', 'to', v)} />
          <AppText style={{ fontWeight: '700' }}>{t('analytics.periodB')}</AppText>
          <DateField label={t('analytics.from')} value={custom.previous.from} onChange={(v) => setPeriod('previous', 'from', v)} />
          <DateField label={t('analytics.to')} value={custom.previous.to} onChange={(v) => setPeriod('previous', 'to', v)} />
        </View>
      ) : null}

      {!valid ? (
        <ErrorText>{t('analytics.invalidPeriod')}</ErrorText>
      ) : (
        <>
          <AppText>
            {t('analytics.periodLine', {
              a: rangeText(periods.current, language),
              b: rangeText(periods.previous, language),
            })}
          </AppText>
          {periods.partial && comparable ? <AppText variant="muted">{t('analytics.partialNote')}</AppText> : null}
          {!check && !comparable ? (
            <AppText style={{ color: theme.danger }}>
              {t('analytics.lengthMismatch', { a: periodDays(periods.current), b: periodDays(periods.previous) })}
            </AppText>
          ) : null}
          {check && !check.sameLength ? (
            <AppText style={{ color: theme.danger }}>
              {t('analytics.lengthMismatch', { a: periodDays(custom.current), b: periodDays(custom.previous) })}
            </AppText>
          ) : null}
          {check && check.endsInFuture ? <ErrorText>{t('analytics.futureNote')}</ErrorText> : null}
        </>
      )}

      {c && empty ? <AppText variant="muted">{t('analytics.compareEmpty')}</AppText> : null}
      {c && !empty ? (
        <>
          <DeltaRow label={t('analytics.rows.workouts')} d={c.workouts} format={num} showChange={comparable} />
          <DeltaRow label={t('analytics.rows.sets')} d={c.sets} format={num} showChange={comparable} />
          <DeltaRow label={t('analytics.rows.volume')} d={c.volumeKg} format={(v) => formatVolume(v, unit, locale)} showChange={comparable} />
          <DeltaRow label={t('analytics.rows.duration')} d={c.durationMs} format={(v) => hoursMinutes(v, t)} showChange={comparable} />

          <IconLabel icon="dumbbell" variant="heading">{t('analytics.weightsTitle')}</IconLabel>
          {c.weights.length === 0 ? (
            <AppText variant="muted">{t('analytics.weightsEmpty')}</AppText>
          ) : (
            c.weights.slice(0, MAX_WEIGHT_ROWS).map((w) => (
              <View key={w.exerciseId} style={[styles.deltaRow, { borderColor: theme.border }]}>
                <AppText>{exerciseName(w, language)}</AppText>
                <AppText variant="muted">
                  {formatWeightValue(w.previous, unit)} → {formatWeightValue(w.current, unit)} {unit}{' '}
                  {w.diff === 0 || formatWeightValue(w.previous, unit) === formatWeightValue(w.current, unit)
                    ? `(${t('analytics.noChange')})`
                    : `(${w.diff > 0 ? '+' : '−'}${formatWeightValue(Math.abs(w.diff), unit)})`}
                </AppText>
              </View>
            ))
          )}
          {c.weights.length > MAX_WEIGHT_ROWS ? (
            <AppText variant="muted">{t('analytics.moreExercises', { count: c.weights.length - MAX_WEIGHT_ROWS })}</AppText>
          ) : null}

          <IconLabel icon="body" variant="heading">{t('analytics.musclesTitle')}</IconLabel>
          {c.muscles.map((m) => (
            <View key={m.muscle} style={styles.muscleRow}>
              <AppText style={styles.muscleName}>{t(`muscles.${m.muscle}`)}</AppText>
              <AppText style={{ fontWeight: '700' }}>{num(m.current)}</AppText>
              <AppText variant="muted">{t('analytics.vs', { value: num(m.previous) })}</AppText>
            </View>
          ))}
          <AppText variant="muted" style={styles.note}>{t('analytics.musclesNote')}</AppText>
          <View style={styles.wrap}>
            <Button label={t('dashboard.openMuscles')} variant="secondary" onPress={() => router.push('/muscles')} />
          </View>
        </>
      ) : null}
    </Card>
  );
}

export default function AnalyticsScreen() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const { workouts, error, now, reload } = useCompletedWorkouts();
  const [includeWarmups, setIncludeWarmups] = useState(false);
  const opts = useMemo<VolumeOptions>(() => ({ includeWarmups }), [includeWarmups]);
  const header = <Stack.Screen options={{ title: t('analytics.title') }} />;

  if (error && !workouts) return <>{header}<ErrorState onRetry={reload} /></>;
  if (!workouts) return <>{header}<LoadingState /></>;
  if (workouts.length === 0) {
    return <>{header}<EmptyState icon="chart" title={t('analytics.emptyTitle')} body={t('analytics.emptyBody')} /></>;
  }

  return (
    <>
      {header}
      <Screen scroll>
        <View style={styles.wrap}>
          <Chip
            label={includeWarmups ? t('analytics.warmupsIncluded') : t('analytics.warmupsExcluded')}
            selected={includeWarmups}
            onPress={() => setIncludeWarmups((x) => !x)}
          />
        </View>
        <VolumeSection workouts={workouts} now={now} unit={settings.weightUnit} opts={opts} />
        <CompareSection workouts={workouts} now={now} unit={settings.weightUnit} opts={opts} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { fontSize: 13 },
  deltaValue: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  deltaRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, gap: 2 },
  customBox: { gap: 8 },
  muscleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muscleName: { flex: 1 },
});
