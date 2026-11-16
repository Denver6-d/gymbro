import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Exercise } from '@/data';
import { DIFFICULTIES, EQUIPMENT, MOVEMENTS, MUSCLES, type Muscle } from '@/domain/catalog';
import {
  activeFilterCount,
  EMPTY_FILTER,
  exerciseName,
  filterExercises,
  type ExerciseFilter,
} from '@/domain/exerciseSearch';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useExercises } from '@/state/useExercises';
import { ActiveWorkoutBanner } from '@/ui/ActiveWorkoutBanner';
import { AppText } from '@/ui/AppText';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { EmptyState } from '@/ui/EmptyState';
import { haptics } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { SearchInput } from '@/ui/SearchInput';
import { SlidingChips } from '@/ui/SlidingChips';
import { Snackbar, type SnackbarContent } from '@/ui/Snackbar';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { TOUCH, useTheme } from '@/ui/theme';

/** Toggle a single-select filter value: tapping the selected chip clears it. */
const toggle = <T,>(current: T | null, value: T): T | null => (current === value ? null : value);

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);
const quick = (ms: number) => ({ duration: ms, reduceMotion: ReduceMotion.System });
/** Rows fade in/out as the search or filters change; the rest of the list closes the gap. */
const rowEntering = FadeIn.duration(180).reduceMotion(ReduceMotion.System);
const rowExiting = FadeOut.duration(150).reduceMotion(ReduceMotion.System);
const listLayout = LinearTransition.duration(220).reduceMotion(ReduceMotion.System);
const FILTER_ANIM_WINDOW_MS = 400;

const ExerciseRow = memo(function ExerciseRow({
  exercise,
  onToggleFavorite,
  animateIn,
}: {
  exercise: Exercise;
  onToggleFavorite: (exercise: Exercise, next: boolean) => void;
  /** Fade in only right after a search/filter change, not when scrolled into view. */
  animateIn: boolean;
}) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  // Star pops when it becomes a favourite (not on mount, not when removed).
  const pop = useSharedValue(1);
  const wasFav = useRef(exercise.isFavorite);
  useEffect(() => {
    if (exercise.isFavorite && !wasFav.current) pop.value = withSequence(withTiming(1.35, quick(130)), withTiming(1, quick(170)));
    wasFav.current = exercise.isFavorite;
  }, [exercise.isFavorite, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <Reanimated.View entering={animateIn ? rowEntering : undefined} exiting={rowExiting} style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [styles.rowMain, { opacity: pressed ? 0.6 : 1 }]}
        onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } })}
      >
        <View style={[styles.thumb, { backgroundColor: theme.primaryMuted }]}>
          <Icon name="dumbbell" size={22} color={theme.primary} />
        </View>
        <View style={styles.rowText}>
          <AppText variant="heading" numberOfLines={2}>
            {exerciseName(exercise, language)}
          </AppText>
          <View style={styles.metaRow}>
            <View style={[styles.musclePill, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
              <AppText variant="small" style={{ color: theme.text }} numberOfLines={1}>
                {t(`muscles.${exercise.primaryMuscle}`)}
              </AppText>
            </View>
            <AppText variant="muted" numberOfLines={1} style={styles.flexShrink}>
              {t(`equipment.${exercise.equipment}`)}
              {exercise.isCustom ? ` · ${t('library.custom')}` : ''}
            </AppText>
          </View>
        </View>
      </Pressable>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={exercise.isFavorite ? t('library.removeFavorite') : t('library.addFavorite')}
        onPress={() => onToggleFavorite(exercise, !exercise.isFavorite)}
        style={[styles.star, popStyle]}
        hitSlop={4}
      >
        <Icon
          name="star"
          size={26}
          color={exercise.isFavorite ? theme.primary : theme.textMuted}
          fill={exercise.isFavorite ? theme.primary : undefined}
        />
      </AnimatedPressable>
    </Reanimated.View>
  );
});

function ChipGroup<T extends string>({
  title,
  values,
  selected,
  label,
  onSelect,
}: {
  title: string;
  values: readonly T[];
  selected: T | null;
  label: (v: T) => string;
  onSelect: (v: T) => void;
}) {
  return (
    <View style={styles.group}>
      <AppText variant="muted">{title}</AppText>
      <View style={styles.wrapRow}>
        {values.map((v) => (
          <Chip key={v} label={label(v)} selected={selected === v} onPress={() => onSelect(v)} />
        ))}
      </View>
    </View>
  );
}

export default function LibraryScreen() {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { state, reload, toggleFavorite, favoriteError } = useExercises();
  const [filter, setFilter] = useState<ExerciseFilter>(EMPTY_FILTER);
  const [expanded, setExpanded] = useState(false);
  const [snack, setSnack] = useState<SnackbarContent | null>(null);
  const snackId = useRef(0);
  // When the search/filters last changed: rows mounting soon after are new results (fade in);
  // rows mounting later are just scrolled into view (no fade, no blank flashes on fast scroll).
  const filterChangedAt = useRef(0);
  const prevFilter = useRef(filter);
  if (prevFilter.current !== filter) {
    prevFilter.current = filter;
    filterChangedAt.current = Date.now();
  }

  const results = useMemo(
    () => (state.status === 'ready' ? filterExercises(state.exercises, filter, language) : []),
    [state, filter, language],
  );
  const muscleItems = useMemo(() => MUSCLES.map((m) => ({ key: m, label: t(`muscles.${m}`) })), [t]);

  const onToggleFavorite = useCallback(
    (exercise: Exercise, next: boolean) => {
      haptics.select();
      toggleFavorite(exercise.id, next);
      snackId.current += 1;
      setSnack({ id: snackId.current, text: next ? t('library.favoriteAdded') : t('library.favoriteRemoved'), durationMs: 1800 });
    },
    [toggleFavorite, t],
  );
  const hideSnack = useCallback(() => setSnack(null), []);

  if (state.status === 'loading') return <LoadingState />;
  if (state.status === 'error') return <ErrorState onRetry={reload} />;

  const set = (patch: Partial<ExerciseFilter>) => setFilter((f) => ({ ...f, ...patch }));
  const extraActive = activeFilterCount(filter);

  return (
    <View style={[styles.fill, { backgroundColor: theme.bg }]}>
      <ActiveWorkoutBanner />
      <View style={styles.header}>
        <SearchInput
          value={filter.query}
          onChangeText={(query) => set({ query })}
          placeholder={t('library.searchPlaceholder')}
          clearLabel={t('library.clearSearch')}
        />

        <SlidingChips<Muscle> items={muscleItems} selected={filter.muscle} onSelect={(m) => set({ muscle: toggle(filter.muscle, m) })} />

        <View style={styles.wrapRow}>
          <Chip icon="plus" label={t('library.addCustom')} action selected={false} onPress={() => router.push('/exercise/form')} />
          <Chip icon="star" label={t('library.favorites')} selected={filter.favoritesOnly} onPress={() => set({ favoritesOnly: !filter.favoritesOnly })} />
          <Chip
            icon={expanded ? 'chevronUp' : 'chevronDown'}
            label={expanded ? t('library.lessFilters') : t('library.moreFilters')}
            selected={false}
            onPress={() => setExpanded((x) => !x)}
          />
          {extraActive > 0 || filter.query ? (
            <Chip icon="close" label={t('library.clearFilters')} selected={false} onPress={() => setFilter(EMPTY_FILTER)} />
          ) : null}
        </View>

        {expanded ? (
          <>
            <ChipGroup title={t('library.equipment')} values={EQUIPMENT} selected={filter.equipment} label={(v) => t(`equipment.${v}`)} onSelect={(v) => set({ equipment: toggle(filter.equipment, v) })} />
            <ChipGroup title={t('library.movement')} values={MOVEMENTS} selected={filter.movement} label={(v) => t(`movement.${v}`)} onSelect={(v) => set({ movement: toggle(filter.movement, v) })} />
            <ChipGroup title={t('library.difficulty')} values={DIFFICULTIES} selected={filter.difficulty} label={(v) => t(`difficulty.${v}`)} onSelect={(v) => set({ difficulty: toggle(filter.difficulty, v) })} />
          </>
        ) : null}

        {favoriteError ? <ErrorText>{t('library.favoriteError')}</ErrorText> : null}
        <AppText variant="muted">{t('library.results', { count: results.length })}</AppText>
      </View>

      {results.length === 0 ? (
        <View style={styles.fill}>
          <EmptyState icon="search" title={t('library.noResultsTitle')} body={t('library.noResultsBody')} />
          <View style={styles.emptyAction}>
            <Button label={t('library.clearFilters')} variant="secondary" onPress={() => setFilter(EMPTY_FILTER)} />
          </View>
        </View>
      ) : (
        <Reanimated.FlatList
          data={results}
          keyExtractor={(e) => e.id}
          renderItem={({ item }) => (
            <ExerciseRow exercise={item} onToggleFavorite={onToggleFavorite} animateIn={Date.now() - filterChangedAt.current < FILTER_ANIM_WINDOW_MS} />
          )}
          // Rows already on screen when the list first appears don't animate; later changes do.
          skipEnteringExitingAnimations
          itemLayoutAnimation={listLayout}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      )}
      <Snackbar content={snack} onHide={hideSnack} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, gap: 10 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  group: { gap: 6 },
  list: { paddingHorizontal: 16, paddingBottom: 88, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingStart: 12, minHeight: 72 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  thumb: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  musclePill: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 1 },
  flexShrink: { flexShrink: 1 },
  star: { width: TOUCH + 8, height: TOUCH + 8, alignItems: 'center', justifyContent: 'center' },
  emptyAction: { flexDirection: 'row', paddingHorizontal: 32, paddingBottom: 32 },
});
