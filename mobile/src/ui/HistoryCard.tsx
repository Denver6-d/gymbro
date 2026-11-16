import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { WeightUnit, WorkoutExercise } from '@/data';
import { exerciseName } from '@/domain/exerciseSearch';
import { formatWeightValue } from '@/domain/sets';
import { formatVolume } from '@/domain/units';
import { formatDuration } from '@/domain/workoutTime';
import { formatLongDate, formatTime, localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import type { HistoryItem } from '@/state/useWorkoutHistory';
import { AppText } from './AppText';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { IconLabel } from './IconLabel';
import { space, TOUCH, useTheme } from './theme';

/** Expand/collapse: the card's height eases to its new size, the details fade. */
const cardLayout = LinearTransition.duration(240).reduceMotion(ReduceMotion.System);
const detailsIn = FadeIn.duration(200).reduceMotion(ReduceMotion.System);
const detailsOut = FadeOut.duration(120).reduceMotion(ReduceMotion.System);

function MiniStat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.mini}>
      <AppText
        variant="heading"
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.miniValue, { color: accent ? theme.primaryText : theme.text }]}
      >
        {value}
      </AppText>
      <AppText variant="small" numberOfLines={2} style={styles.miniLabel}>
        {label}
      </AppText>
    </View>
  );
}

/** Heaviest completed working set (the one people remember), or null. */
function topSet(we: WorkoutExercise) {
  let best: { weightKg: number; reps: number } | null = null;
  for (const s of we.sets) {
    if (!s.isCompleted || s.setType === 'warmup' || s.weightKg === null || s.reps === null) continue;
    if (!best || s.weightKg > best.weightKg || (s.weightKg === best.weightKg && s.reps > best.reps)) best = { weightKg: s.weightKg, reps: s.reps };
  }
  return best;
}

/** One line per exercise: name, completed sets, top set. */
function Details({ exercises, unit }: { exercises: WorkoutExercise[]; unit: WeightUnit }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  return (
    <Reanimated.View entering={detailsIn} exiting={detailsOut} style={[styles.details, { borderTopColor: theme.border }]}>
      {exercises.map((we) => {
        const done = we.sets.filter((s) => s.isCompleted).length;
        const top = topSet(we);
        return (
          <View key={we.id} style={styles.detailRow}>
            <AppText style={styles.flex} numberOfLines={1}>
              {exerciseName(we, language)}
            </AppText>
            <AppText variant="muted">
              {t('history.exerciseSets', { count: done })}
              {top ? ` · ${formatWeightValue(top.weightKg, unit)} ${unit} × ${top.reps}` : ''}
            </AppText>
          </View>
        );
      })}
    </Reanimated.View>
  );
}

/**
 * One completed workout; tapping opens its full details. With `expandable`, a toggle at the
 * bottom shows each exercise (sets and top set) in place, with a short height animation.
 */
export const HistoryCard = memo(function HistoryCard({
  item,
  unit,
  expandable = false,
}: {
  item: HistoryItem;
  unit: WeightUnit;
  expandable?: boolean;
}) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withTiming(expanded ? 1 : 0, { duration: 200, reduceMotion: ReduceMotion.System });
  }, [expanded, turn]);
  const chevronStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));

  const { workout: w, summary: s } = item;
  const end = w.endedAt ?? w.startedAt;
  const done = w.exercises.filter((we) => we.sets.some((x) => x.isCompleted));
  const names = done.map((we) => exerciseName(we, language)).join(' · ');
  const statsLine = t('history.cardLine', {
    exercises: s.exercisesDone,
    sets: s.completedSets,
    volume: formatVolume(s.volumeKg, unit, localeTag(language)),
  });

  return (
    // The wrapper animates the height change; the card itself stays a plain Pressable.
    <Reanimated.View layout={expandable ? cardLayout : undefined}>
    <Pressable
      accessibilityRole="button"
      // One button for screen readers: name, date and the full stats sentence (the number
      // tiles alone would read as bare figures).
      accessibilityLabel={[w.name, formatLongDate(w.startedAt, language), statsLine].join(language === 'ar' ? '، ' : ', ')}
      onPress={() => router.push({ pathname: '/history/[id]', params: { id: w.id } })}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <AppText variant="heading" numberOfLines={1}>{w.name}</AppText>
      {w.programName ? (
        <IconLabel icon="programs" color={theme.primaryText} iconSize={16}>
          {t('workout.programLine', { program: w.programName, day: w.programDayName ?? '' })}
        </IconLabel>
      ) : null}
      <AppText>{formatLongDate(w.startedAt, language)}</AppText>
      <IconLabel icon="timer" variant="muted" iconColor={theme.textMuted} iconSize={16}>
        {formatTime(w.startedAt, language)} – {formatTime(end, language)} · {formatDuration(s.durationMs)}
      </IconLabel>
      {/* Three glanceable numbers; screen readers get the full sentence from the card's label. */}
      <View style={[styles.stats, { backgroundColor: theme.surfaceRaised }]}>
        <MiniStat label={t('workout.summary.exercises')} value={String(s.exercisesDone)} />
        <MiniStat label={t('workout.summary.completedSets')} value={String(s.completedSets)} />
        <MiniStat label={t('workout.summary.volume')} value={formatVolume(s.volumeKg, unit, localeTag(language))} accent />
      </View>
      {expandable && expanded ? (
        <Details exercises={done} unit={unit} />
      ) : names ? (
        <AppText variant="muted" numberOfLines={2} style={{ fontSize: 13 }}>{names}</AppText>
      ) : null}
      {expandable && done.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => {
            haptics.select();
            setExpanded((x) => !x);
          }}
          style={({ pressed }) => [styles.toggle, { opacity: pressed ? 0.6 : 1 }]}
        >
          <AppText variant="small" style={{ color: theme.primaryText }}>
            {expanded ? t('history.hideExercises') : t('history.showExercises')}
          </AppText>
          <Reanimated.View style={chevronStyle}>
            <Icon name="chevronDown" size={18} color={theme.primaryText} />
          </Reanimated.View>
        </Pressable>
      ) : null}
    </Pressable>
    </Reanimated.View>
  );
});

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 4 },
  stats: { flexDirection: 'row', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 4, marginVertical: 4 },
  mini: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  miniValue: { fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'center' },
  miniLabel: { textAlign: 'center' },
  details: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm, gap: space.xs },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: TOUCH - 8 },
});
