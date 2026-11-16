import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import type { WeekDay } from '@/domain/dashboard';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from './AppText';
import { useTheme } from './theme';

const BAR_W = 22;
const CHART_H = 72;
const MIN_BAR = 6;

/**
 * Seven columns, one per day of the current week; bar height = training time that day.
 * Columns are laid out with flexbox, so they follow the reading direction (RTL in Arabic).
 */
export function WeekChart({ days }: { days: WeekDay[] }) {
  const theme = useTheme();
  const { language } = useAppLocale();
  const weekday = new Intl.DateTimeFormat(localeTag(language), { weekday: 'narrow' });
  const max = Math.max(...days.map((d) => d.durationMs), 1);

  return (
    <View style={styles.row} accessibilityRole="image">
      {days.map((d) => {
        const trained = d.workouts > 0;
        const h = trained ? Math.max(MIN_BAR, (d.durationMs / max) * (CHART_H - 4)) : 0;
        return (
          <View key={d.dayStart} style={styles.col}>
            <Svg width={BAR_W} height={CHART_H}>
              {trained ? (
                <Rect x={0} y={CHART_H - h} width={BAR_W} height={h} rx={6} fill={theme.primary} />
              ) : (
                <Circle
                  cx={BAR_W / 2}
                  cy={CHART_H - 4}
                  r={3}
                  fill={d.isFuture ? 'none' : theme.border}
                  stroke={theme.border}
                  strokeWidth={1}
                />
              )}
            </Svg>
            <View style={[styles.label, d.isToday && { backgroundColor: theme.primary }]}>
              <AppText
                style={{
                  fontSize: 13,
                  fontWeight: d.isToday ? '700' : '400',
                  color: d.isToday ? theme.onPrimary : d.isFuture ? theme.textMuted : theme.text,
                }}
              >
                {weekday.format(new Date(d.dayStart))}
              </AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  col: { flex: 1, alignItems: 'center', gap: 6 },
  label: { minWidth: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
