import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { MUSCLES } from '@/domain/catalog';
import {
  DATE_PRESETS,
  DURATION_BUCKETS,
  EMPTY_HISTORY_FILTER,
  FREE_WORKOUTS,
  filterHistory,
  historyFilterCount,
  historyPrograms,
  type HistoryFilter,
} from '@/domain/historyFilter';
import { Chip } from '@/ui/Chip';
import { SearchInput } from '@/ui/SearchInput';
import { useSettings } from '@/state/SettingsContext';
import { useWorkoutHistory } from '@/state/useWorkoutHistory';
import { ActiveWorkoutBanner } from '@/ui/ActiveWorkoutBanner';
import { HistoryCard } from '@/ui/HistoryCard';
import { CalendarHeatmap } from '@/ui/CalendarHeatmap';
import { AppText } from '@/ui/AppText';
import { EmptyState } from '@/ui/EmptyState';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { useTheme } from '@/ui/theme';

const toggle = <T,>(current: T | null, value: T): T | null => (current === value ? null : value);
/** Cards below an expanded/collapsed one slide to their new place. */
const listLayout = LinearTransition.duration(240).reduceMotion(ReduceMotion.System);

function FilterPanel({
  filter,
  onChange,
  programs,
}: {
  filter: HistoryFilter;
  onChange: (f: HistoryFilter) => void;
  programs: { id: string; name: string }[];
}) {
  const { t } = useTranslation();
  const set = (patch: Partial<HistoryFilter>) => onChange({ ...filter, ...patch });
  return (
    <View style={styles.panel}>
      {programs.length > 0 ? (
        <>
          <AppText variant="muted">{t('history.filterProgram')}</AppText>
          <View style={styles.wrapRow}>
            {programs.map((p) => (
              <Chip key={p.id} icon="programs" label={p.name} selected={filter.program === p.id} onPress={() => set({ program: toggle(filter.program, p.id) })} />
            ))}
            <Chip
              label={t('history.freeWorkouts')}
              selected={filter.program === FREE_WORKOUTS}
              onPress={() => set({ program: toggle(filter.program, FREE_WORKOUTS) })}
            />
          </View>
        </>
      ) : null}
      <AppText variant="muted">{t('history.filterDate')}</AppText>
      <View style={styles.wrapRow}>
        {DATE_PRESETS.map((d) => (
          <Chip key={d} label={t(`history.dates.${d}`)} selected={filter.date === d} onPress={() => set({ date: toggle(filter.date, d) })} />
        ))}
      </View>
      <AppText variant="muted">{t('history.filterExercise')}</AppText>
      <SearchInput
        value={filter.exerciseQuery}
        onChangeText={(exerciseQuery) => set({ exerciseQuery })}
        placeholder={t('history.exercisePlaceholder')}
        clearLabel={t('library.clearSearch')}
      />
      <AppText variant="muted">{t('history.filterMuscle')}</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} keyboardShouldPersistTaps="handled">
        {MUSCLES.map((m) => (
          <Chip key={m} label={t(`muscles.${m}`)} selected={filter.muscle === m} onPress={() => set({ muscle: toggle(filter.muscle, m) })} />
        ))}
      </ScrollView>
      <AppText variant="muted">{t('history.filterDuration')}</AppText>
      <View style={styles.wrapRow}>
        {DURATION_BUCKETS.map((b) => (
          <Chip key={b} label={t(`history.durations.${b}`)} selected={filter.duration === b} onPress={() => set({ duration: toggle(filter.duration, b) })} />
        ))}
      </View>
    </View>
  );
}

export default function HistoryScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { settings } = useSettings();
  const { state, reload } = useWorkoutHistory();
  const [filter, setFilter] = useState<HistoryFilter>(EMPTY_HISTORY_FILTER);
  const [showFilters, setShowFilters] = useState(false);

  const items = state.status === 'ready' ? state.items : null;
  const shown = useMemo(() => (items ? filterHistory(items, filter, Date.now()) : []), [items, filter]);
  const programs = useMemo(() => (items ? historyPrograms(items) : []), [items]);
  // The heatmap always shows all training (filters only narrow the list below).
  const heat = useMemo(() => (items ? items.map((i) => ({ startedAt: i.workout.startedAt, volumeKg: i.summary.volumeKg })) : []), [items]);
  const active = historyFilterCount(filter);

  let body;
  if (state.status === 'loading') body = <LoadingState />;
  else if (state.status === 'error') body = <ErrorState onRetry={reload} />;
  else if (state.items.length === 0)
    body = <EmptyState icon="calendar" title={t('history.emptyTitle')} body={t('history.emptyBody')} />;
  else
    body = (
      <Reanimated.FlatList
        data={shown}
        itemLayoutAnimation={listLayout}
        keyExtractor={(i) => i.workout.id}
        renderItem={({ item }) => <HistoryCard item={item} unit={settings.weightUnit} expandable />}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <View style={styles.header}>
            <CalendarHeatmap workouts={heat} />
            <View style={styles.wrapRow}>
              <Chip
                icon={showFilters ? 'chevronUp' : 'search'}
                label={showFilters ? t('history.hideFilters') : active ? `${t('history.filters')} (${active})` : t('history.filters')}
                selected={active > 0}
                onPress={() => setShowFilters((x) => !x)}
              />
              {active > 0 ? (
                <Chip icon="close" label={t('history.clearFilters')} selected={false} onPress={() => setFilter(EMPTY_HISTORY_FILTER)} />
              ) : null}
            </View>
            {showFilters ? <FilterPanel filter={filter} onChange={setFilter} programs={programs} /> : null}
            <AppText variant="muted">
              {active > 0
                ? t('history.countFiltered', { shown: shown.length, total: state.items.length })
                : t('history.count', { count: state.items.length })}
            </AppText>
          </View>
        }
        ListEmptyComponent={
          <EmptyState icon="search" title={t('history.noMatchTitle')} body={t('history.noMatchBody')} />
        }
      />
    );

  return (
    <View style={[styles.fill, { backgroundColor: theme.bg }]}>
      <ActiveWorkoutBanner />
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  header: { gap: 10 },
  panel: { gap: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipRow: { gap: 8 },
});
