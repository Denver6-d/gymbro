import { memo, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Exercise } from '@/data';
import { MUSCLES, type Muscle } from '@/domain/catalog';
import { EMPTY_FILTER, exerciseName, filterExercises } from '@/domain/exerciseSearch';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useExercises } from '@/state/useExercises';
import { AppText } from './AppText';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { ErrorText } from './ErrorText';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { SearchInput } from './SearchInput';
import { SlidingChips } from './SlidingChips';
import { ErrorState, LoadingState } from './StatusViews';
import { useTheme } from './theme';

const PickRow = memo(function PickRow({
  exercise,
  selected,
  inTarget,
  inLabel,
  onToggle,
}: {
  exercise: Exercise;
  selected: boolean;
  inTarget: boolean;
  inLabel: string;
  onToggle: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={() => {
        haptics.select();
        onToggle(exercise.id);
      }}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: theme.surface,
          borderColor: selected ? theme.primary : theme.border,
          borderWidth: selected ? 2 : 1,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View style={styles.rowText}>
        <View style={styles.nameRow}>
          {exercise.isFavorite ? (
            <View accessible accessibilityLabel={t('exercise.favorite')}>
              <Icon name="star" size={16} color={theme.primary} fill={theme.primary} />
            </View>
          ) : null}
          <AppText variant="heading" numberOfLines={2} style={styles.flexText}>
            {exerciseName(exercise, language)}
          </AppText>
        </View>
        <AppText variant="muted" numberOfLines={1}>
          {t(`muscles.${exercise.primaryMuscle}`)} · {t(`equipment.${exercise.equipment}`)}
          {inTarget ? ` · ${inLabel}` : ''}
        </AppText>
      </View>
      <View style={[styles.check, { borderColor: selected ? theme.primary : theme.border, backgroundColor: selected ? theme.primary : 'transparent' }]}>
        {selected ? <Icon name="check" size={18} strokeWidth={3} color={theme.onPrimary} /> : null}
      </View>
    </Pressable>
  );
});

/**
 * Search + muscle filter + multi-select list of library exercises, with a confirm button.
 * Used by the add-exercises screen (workout or program day) and the workout bottom sheet.
 *  - inTarget: exercises already in the workout/day (labelled `inLabel`)
 *  - onConfirm: add the picked exercises in tap order; true on success
 *  - onDone: called after a successful add (close the screen/sheet)
 */
export function ExercisePicker({
  inTarget,
  inLabel,
  onConfirm,
  onDone,
}: {
  inTarget: Set<string>;
  inLabel: string;
  onConfirm: (picked: Exercise[]) => Promise<boolean>;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { state: lib, reload } = useExercises();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [selected, setSelected] = useState<string[]>([]); // keeps tap order = order added
  const [adding, setAdding] = useState(false);
  const [failed, setFailed] = useState(false);

  const results = useMemo(() => {
    if (lib.status !== 'ready') return [];
    const list = filterExercises(lib.exercises, { ...EMPTY_FILTER, query, muscle }, language);
    // Favorites first for quicker picking in the gym.
    return [...list.filter((e) => e.isFavorite), ...list.filter((e) => !e.isFavorite)];
  }, [lib, query, muscle, language]);

  if (lib.status === 'loading') return <LoadingState />;
  if (lib.status === 'error') return <ErrorState onRetry={reload} />;

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const confirm = async () => {
    if (adding || selected.length === 0) return;
    setAdding(true);
    setFailed(false);
    const byId = new Map(lib.exercises.map((e) => [e.id, e]));
    const picked = selected.map((id) => byId.get(id)).filter((e): e is Exercise => !!e);
    if (await onConfirm(picked)) {
      haptics.success();
      onDone();
    } else {
      haptics.warning();
      setFailed(true);
      setAdding(false);
    }
  };

  return (
    <View style={[styles.fill, { backgroundColor: theme.bg }]}>
      <View style={styles.header}>
        <SearchInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('library.searchPlaceholder')}
          clearLabel={t('library.clearSearch')}
        />
        <SlidingChips<Muscle>
          items={MUSCLES.map((m) => ({ key: m, label: t(`muscles.${m}`) }))}
          selected={muscle}
          onSelect={(m) => setMuscle(muscle === m ? null : m)}
        />
      </View>

      {results.length === 0 ? (
        <EmptyState icon="search" title={t('library.noResultsTitle')} body={t('library.noResultsBody')} />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(e) => e.id}
          renderItem={({ item }) => (
            <PickRow
              exercise={item}
              selected={selected.includes(item.id)}
              inTarget={inTarget.has(item.id)}
              inLabel={inLabel}
              onToggle={toggle}
            />
          )}
          extraData={selected}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      )}

      <View style={[styles.footer, { borderTopColor: theme.border, backgroundColor: theme.surface }]}>
        {failed ? <ErrorText>{t('workout.saveError')}</ErrorText> : null}
        <View style={styles.rowFlex}>
          <Button
            label={
              adding
                ? t('workout.picker.adding')
                : selected.length
                  ? t('workout.picker.add', { count: selected.length })
                  : t('workout.picker.selectHint')
            }
            onPress={confirm}
            disabled={adding || selected.length === 0}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flexText: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 10 },
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingHorizontal: 14, minHeight: 64, gap: 12 },
  rowText: { flex: 1, paddingVertical: 10, gap: 2 },
  check: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  footer: { padding: 12, borderTopWidth: 1, gap: 8 },
  rowFlex: { flexDirection: 'row' },
});
