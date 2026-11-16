import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { weekStartFor } from '@/domain/dashboard';
import { monthHeatmap, monthStartOf, type HeatCell } from '@/domain/heatmap';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from './AppText';
import { Text } from './FontText';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { radius, space, TOUCH, useTheme } from './theme';

/** Fill opacity of the brand red per level 1–4 (0 = empty cell). */
const LEVEL_OPACITY = [0, 0.28, 0.5, 0.75, 1] as const;
/** Cells appear one after another, all within ~0.45 s (42 cells × 7 ms + 150 ms). */
const CELL_STAGGER_MS = 7;
const CELL_FADE_MS = 150;

function Cell({ cell, index }: { cell: HeatCell; index: number }) {
  const theme = useTheme();
  if (cell.blank) return <View style={styles.cell} />;
  const strong = cell.level >= 3;
  return (
    <Reanimated.View
      entering={FadeIn.duration(CELL_FADE_MS).delay(index * CELL_STAGGER_MS).reduceMotion(ReduceMotion.System)}
      style={[styles.cell, styles.box, { backgroundColor: theme.surfaceRaised, borderColor: cell.isToday ? theme.text : 'transparent' }]}
    >
      {cell.level > 0 ? <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.primary, opacity: LEVEL_OPACITY[cell.level] }]} /> : null}
      <Text style={[styles.day, { color: strong ? theme.onPrimary : cell.isFuture ? theme.textMuted : theme.text }]}>{cell.dayOfMonth}</Text>
    </Reanimated.View>
  );
}

/**
 * This month's training days, coloured by working volume (darker red = more volume). Week rows
 * follow the reading direction (in Arabic the week starts on the right). Previous months are a
 * tap away; the future is not.
 */
export function CalendarHeatmap({ workouts }: { workouts: { startedAt: number; volumeKg: number }[] }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const now = Date.now();
  const [offset, setOffset] = useState(0); // 0 = this month, -1 = last month…
  const anchor = monthStartOf(now, offset);
  const map = useMemo(() => monthHeatmap(workouts, anchor, weekStartFor(language), now), [workouts, anchor, language, now]);
  const locale = localeTag(language);
  const title = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(anchor);
  const weekdays = useMemo(() => {
    const first = map.weeks[0].find((c) => !c.blank) as Exclude<HeatCell, { blank: true }> | undefined;
    // Names of the 7 columns, from the grid's first column.
    const start = first ? first.dayStart - map.weeks[0].indexOf(first) * 86_400_000 : anchor;
    return Array.from({ length: 7 }, (_, i) =>
      new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(new Date(start + i * 86_400_000 + 12 * 3_600_000)),
    );
  }, [map, anchor, locale]);

  const nav = (dir: -1 | 1) => {
    haptics.select();
    setOffset((o) => Math.min(0, o + dir));
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('history.prevMonth')} onPress={() => nav(-1)} hitSlop={6} style={styles.navBtn}>
          {/* chevronBack/Forward follow the reading direction (they flip in Arabic). */}
          <Icon name="chevronBack" size={22} color={theme.text} />
        </Pressable>
        <View style={styles.titleBox}>
          <AppText variant="heading" style={styles.center}>{title}</AppText>
          <AppText variant="small" style={styles.center}>{t('history.trainingDaysMonth', { count: map.trainingDays })}</AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('history.nextMonth')}
          accessibilityState={{ disabled: offset === 0 }}
          disabled={offset === 0}
          onPress={() => nav(1)}
          hitSlop={6}
          style={[styles.navBtn, { opacity: offset === 0 ? 0.3 : 1 }]}
        >
          <Icon name="chevronForward" size={22} color={theme.text} />
        </Pressable>
      </View>
      <View style={styles.row}>
        {weekdays.map((d, i) => (
          <AppText key={i} variant="small" style={[styles.cell, styles.center]}>{d}</AppText>
        ))}
      </View>
      {/* Keyed by month: switching months replays the fill-in. */}
      <View key={anchor} style={styles.grid} accessible accessibilityLabel={`${title}: ${t('history.trainingDaysMonth', { count: map.trainingDays })}`}>
        {map.weeks.map((week, w) => (
          <View key={w} style={styles.row}>
            {week.map((c, i) => (
              <Cell key={i} cell={c} index={w * 7 + i} />
            ))}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <AppText variant="small">{t('history.less')}</AppText>
        {LEVEL_OPACITY.map((o, i) => (
          <View key={i} style={[styles.legendBox, { backgroundColor: theme.surfaceRaised }]}>
            {i > 0 ? <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.primary, opacity: o }]} /> : null}
          </View>
        ))}
        <AppText variant="small">{t('history.more')}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center' },
  navBtn: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  titleBox: { flex: 1, alignItems: 'center' },
  center: { textAlign: 'center' },
  grid: { gap: 4 },
  row: { flexDirection: 'row', gap: 4 },
  cell: { flex: 1, aspectRatio: 1 },
  box: { borderRadius: 6, borderWidth: 1.5, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  day: { fontSize: 12, fontWeight: '700' },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  legendBox: { width: 14, height: 14, borderRadius: 3, overflow: 'hidden' },
});
