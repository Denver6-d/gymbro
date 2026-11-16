import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ExerciseSession, WeightUnit } from '@/data';
import {
  inRange,
  progressChange,
  progressPoints,
  PROGRESS_METRICS,
  PROGRESS_RANGES,
  weightsUsed,
  type ProgressMetric,
  type ProgressPoint,
  type ProgressRange,
} from '@/domain/exerciseProgress';
import { formatWeightValue } from '@/domain/sets';
import { formatVolume, formatWeight, kgToUnit } from '@/domain/units';
import { formatMediumDate, formatShortDate, localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { IconLabel } from './IconLabel';
import { Chip } from './Chip';
import { LineChart } from './LineChart';

const MAX_WEIGHT_CHIPS = 6;

/** Progress charts of one exercise (SPEC §9.1 weight, §9.2 reps, §9.4 estimated 1RM, volume). */
export function ProgressCard({ sessions, unit }: { sessions: ExerciseSession[]; unit: WeightUnit }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const locale = localeTag(language);
  const weights = useMemo(() => weightsUsed(sessions), [sessions]);
  // Metrics that have at least one point (bodyweight-only exercises have only reps at 0 kg).
  const available = useMemo(
    () => PROGRESS_METRICS.filter((m) => progressPoints(sessions, m, weights[0] ?? null).length > 0),
    [sessions, weights],
  );
  const [metricChoice, setMetric] = useState<ProgressMetric | null>(null);
  const [range, setRange] = useState<ProgressRange>('all');
  const [weightChoice, setWeight] = useState<number | null>(null);
  // Remembered by workout id: after an edit/delete and reload it never points at another session.
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const metric = metricChoice && available.includes(metricChoice) ? metricChoice : available[0];
  const repsWeight = weightChoice !== null && weights.includes(weightChoice) ? weightChoice : weights[0] ?? null;
  const points = useMemo(
    () => (metric ? inRange(progressPoints(sessions, metric, repsWeight), range, Date.now()) : []),
    [sessions, metric, repsWeight, range],
  );
  if (!metric) return null;

  const found = points.findIndex((p) => p.workoutId === selectedId);
  const selected = found >= 0 ? found : points.length - 1;
  const setSelected = (i: number) => setSelectedId(points[i]?.workoutId ?? null);
  const change = progressChange(points);

  const toDisplay = (kg: number) => (metric === 'reps' ? kg : kgToUnit(kg, unit));
  const valueText = (v: number) => {
    if (metric === 'reps') return `${v} ${t('records.repsUnit')}`;
    if (metric === 'volume') return formatVolume(v, unit, locale);
    if (metric === 'e1rm') return `≈ ${formatWeight(v, unit)}`;
    return `${formatWeightValue(v, unit)} ${unit}`;
  };
  /** Equal once formatted for display (100 lb vs 45.36 kg, 453.592 vs 453.6 kg) → no change, never "−0". */
  const unchanged = (a: number, b: number) => a === b || valueText(a) === valueText(b);
  const diffText = (d: number) => {
    const abs = Math.abs(d);
    const sign = d > 0 ? '+' : '−';
    if (metric === 'reps') return `${sign}${abs}`;
    if (metric === 'volume') return `${sign}${formatVolume(abs, unit, locale)}`;
    // Same precision as the values next to it; an estimated value's difference stays estimated.
    if (metric === 'e1rm') return `≈ ${sign}${formatWeight(abs, unit)}`;
    return `${sign}${formatWeightValue(abs, unit)} ${unit}`;
  };
  const axisText = (v: number) => {
    if (metric === 'volume' || metric === 'reps') return new Intl.NumberFormat(locale).format(Math.round(v));
    return String(Math.round(v * 10) / 10);
  };
  const setText = (p: ProgressPoint) =>
    p.weightKg !== null && p.reps !== null ? `${formatWeightValue(p.weightKg, unit)} ${unit} × ${p.reps}` : null;
  const reset = () => setSelectedId(null);

  const sel = points[selected];

  return (
    <Card>
      <IconLabel icon="trendingUp" variant="heading">
        {t('progress.title')}
      </IconLabel>
      <View style={styles.wrap}>
        {available.map((m) => (
          <Chip key={m} label={t(`progress.metrics.${m}`)} selected={m === metric} onPress={() => { setMetric(m); reset(); }} />
        ))}
      </View>
      {metric === 'reps' && weights.length > 1 ? (
        <>
          <AppText variant="muted">{t('progress.atWeight')}</AppText>
          <View style={styles.wrap}>
            {weights.slice(0, MAX_WEIGHT_CHIPS).map((w) => (
              <Chip
                key={w}
                label={`${formatWeightValue(w, unit)} ${unit}`}
                selected={w === repsWeight}
                onPress={() => { setWeight(w); reset(); }}
              />
            ))}
          </View>
        </>
      ) : null}
      <View style={styles.wrap}>
        {PROGRESS_RANGES.map((r) => (
          <Chip key={r} label={t(`progress.ranges.${r}`)} selected={r === range} onPress={() => { setRange(r); reset(); }} />
        ))}
      </View>

      {points.length === 0 ? (
        <AppText variant="muted">{t('progress.noneInRange')}</AppText>
      ) : (
        <>
          <LineChart
            points={points.map((p) => ({ startedAt: p.startedAt, value: toDisplay(p.value) }))}
            formatY={axisText}
            formatX={(ms) => formatShortDate(ms, language)}
            selected={selected}
            onSelect={setSelected}
          />
          {sel ? (
            <View style={styles.selected}>
              <AppText style={{ fontWeight: '700' }}>
                {formatMediumDate(sel.startedAt, language)}: {valueText(sel.value)}
              </AppText>
              {setText(sel) && metric !== 'weight' ? <AppText variant="muted">{t('progress.fromSet', { set: setText(sel) })}</AppText> : null}
              <View style={styles.row}>
                <Button
                  label={t('progress.openWorkout')}
                  variant="secondary"
                  onPress={() => router.push({ pathname: '/history/[id]', params: { id: sel.workoutId } })}
                />
              </View>
            </View>
          ) : null}
          {change ? (
            <AppText>
              {t('progress.change', {
                from: valueText(change.first.value),
                to: valueText(change.last.value),
                diff: unchanged(change.first.value, change.last.value) ? t('analytics.noChange') : diffText(change.diff),
                percent:
                  change.percent === null || unchanged(change.first.value, change.last.value)
                    ? ''
                    : ` (${change.percent > 0 ? '+' : ''}${change.percent}%)`,
              })}
              {'\n'}
              {t('progress.best', { value: valueText(change.best.value), date: formatShortDate(change.best.startedAt, language) })}
            </AppText>
          ) : (
            <AppText variant="muted">{t('progress.needTwo')}</AppText>
          )}
        </>
      )}
      <AppText variant="muted" style={styles.note}>{t(`progress.notes.${metric}`)}</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row' },
  selected: { gap: 4 },
  note: { fontSize: 13 },
});
