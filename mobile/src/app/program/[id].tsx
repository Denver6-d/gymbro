import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
// Gesture-aware: a lifted (dragged) day blocks the scroll instead of fighting it.
import { ScrollView } from 'react-native-gesture-handler';
import { Text } from '@/ui/FontText';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { repos, type ProgramDay } from '@/data';
import { newId } from '@/data/ids';
import { NAME_MAX } from '@/domain/customExercise';
import { dayPlanStats, formatPlannedVolume } from '@/domain/programPlan';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useSettings } from '@/state/SettingsContext';
import { useProgramEditor } from '@/state/useProgramEditor';
import { haptics } from '@/ui/haptics';
import { AppText } from '@/ui/AppText';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Icon } from '@/ui/Icon';
import { IconLabel } from '@/ui/IconLabel';
import type { IconName } from '@/ui/icons';
import { ProgramSummary } from '@/ui/ProgramSummary';
import { SaveIndicator } from '@/ui/SaveIndicator';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { useTheme } from '@/ui/theme';
import { ReorderableDays } from '@/ui/program/ReorderableDays';
import { Snackbar, type SnackbarContent } from '@/ui/Snackbar';
import { createUndoQueue, UNDO_MS, type UndoQueue } from '@/domain/undoQueue';

function DayCard({
  day,
  index,
  isLast,
  color,
  onMove,
}: {
  day: ProgramDay;
  index: number;
  isLast: boolean;
  color: string;
  onMove: (dir: -1 | 1) => void;
}) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const { settings } = useSettings();
  const theme = useTheme();
  const s = dayPlanStats(day);

  const iconBtn = (icon: IconName, label: string, onPress: () => void, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.icon, { borderColor: theme.border, opacity: disabled ? 0.3 : pressed ? 0.6 : 1 }]}
    >
      <Icon name={icon} size={20} color={theme.text} />
    </Pressable>
  );

  return (
    <View style={[styles.dayCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/program/day', params: { programId: day.programId, dayId: day.id } })}
        style={({ pressed }) => [styles.dayMain, { opacity: pressed ? 0.6 : 1 }]}
      >
        <View style={[styles.dayIndex, { backgroundColor: day.isRest ? theme.border : color }]}>
          <Text style={{ color: day.isRest ? theme.text : '#FFFFFF', fontWeight: '800' }}>{index + 1}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="heading" numberOfLines={1}>{day.name}</AppText>
          {day.isRest ? (
            <IconLabel icon="moon" variant="muted" iconColor={theme.textMuted} iconSize={16}>
              {t('programs.days.restBadge')}
            </IconLabel>
          ) : s.exercises === 0 ? (
            <AppText variant="muted">{t('programs.days.noExercises')}</AppText>
          ) : (
            <>
              <AppText variant="muted" numberOfLines={1}>
                {s.muscles.map((m) => t(`muscles.${m}`)).join(' · ')}
              </AppText>
              <AppText variant="muted">{t('programs.days.summary', { exercises: s.exercises, sets: s.sets })}</AppText>
              {s.volumeMinKg !== null && s.volumeMaxKg !== null ? (
                <AppText variant="muted" style={{ fontSize: 13 }}>
                  {t('programs.days.plannedVolume', {
                    volume: formatPlannedVolume(s.volumeMinKg, s.volumeMaxKg, settings.weightUnit, localeTag(language)),
                  })}
                </AppText>
              ) : null}
            </>
          )}
        </View>
      </Pressable>
      <View style={styles.dayButtons}>
        {iconBtn('chevronUp', t('programs.days.moveUp'), () => onMove(-1), index === 0)}
        {iconBtn('chevronDown', t('programs.days.moveDown'), () => onMove(1), isLast)}
      </View>
    </View>
  );
}

export default function ProgramDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const theme = useTheme();
  const { state, reload, run, enqueue, saveStatus, addDay, moveDay, reorderDays, removeDayNow } = useProgramEditor(id);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Swipe-deleted days are only hidden at first; the real delete happens when the Undo
  // snackbar times out, on leaving the screen, or before another structural edit.
  const [pending, setPending] = useState<string[]>([]);
  const [snack, setSnack] = useState<SnackbarContent | null>(null);
  const removeRef = useRef(removeDayNow);
  removeRef.current = removeDayNow;
  const queueRef = useRef<UndoQueue | null>(null);
  if (!queueRef.current) {
    queueRef.current = createUndoQueue({
      delayMs: UNDO_MS,
      // Leaves the in-memory program at once (edits right after see the real list); DB write queued.
      commit: (dayId) => removeRef.current(dayId),
      onChange: setPending,
    });
  }
  const queue = queueRef.current;
  // Leaving the screen applies pending deletes; their Undo is then gone, so hide its snackbar too.
  const applyPending = useCallback(() => {
    queue.flush();
    setSnack(null);
  }, [queue]);
  useFocusEffect(useCallback(() => () => applyPending(), [applyPending]));
  // Lifting a day to drag applies pending deletes first, so the new order never has to place
  // a hidden day (they are already hidden, so nothing on screen moves).
  const onDragChange = useCallback(
    (d: boolean) => {
      if (d) applyPending();
      setDragging(d);
    },
    [applyPending],
  );
  const snackId = useRef(0);
  const deleteDay = useCallback(
    (day: ProgramDay) => {
      haptics.warning();
      queue.remove(day.id);
      snackId.current += 1;
      setSnack({
        id: snackId.current,
        text: t('programs.days.deleted', { name: day.name }),
        actionLabel: t('common.undo'),
        onAction: () => queue.undo(day.id),
        durationMs: UNDO_MS,
      });
    },
    [queue, t],
  );
  const hideSnack = useCallback(() => setSnack(null), []);

  const header = <Stack.Screen options={{ title: t('programs.detail.title') }} />;
  if (state.status === 'loading') return <>{header}<LoadingState /></>;
  if (state.status === 'error') return <>{header}<ErrorState onRetry={reload} /></>;
  if (state.status === 'notFound')
    return <>{header}<EmptyState icon="programs" title={t('programs.detail.notFoundTitle')} body={t('programs.detail.notFoundBody')} /></>;

  const p = state.program;
  const archived = p.status === 'archived';
  const visibleDays = p.days.filter((d) => !pending.includes(d.id));

  const act = async (op: () => Promise<boolean>) => {
    if (busy) return;
    applyPending(); // apply swiped deletes first, so the edit sees the real list
    setBusy(true);
    setFailed(false);
    if (!(await op())) setFailed(true);
    setBusy(false);
  };

  const newDay = (isRest: boolean) =>
    act(() => addDay(isRest ? t('programs.days.restName') : t('programs.days.defaultName', { n: visibleDays.length + 1 }), isRest));

  // Both go through the program write queue, so a copy includes every edit made just before.
  const duplicate = () =>
    act(async () => {
      const copyId = newId();
      const name = `${p.name} ${t('programs.detail.copySuffix')}`.slice(0, NAME_MAX);
      const ok = await enqueue(() => repos.programs.duplicate(p.id, copyId, name));
      if (ok) router.replace({ pathname: '/program/[id]', params: { id: copyId } });
      return ok;
    });

  const confirmDelete = () =>
    Alert.alert(t('programs.detail.deleteTitle'), t('programs.detail.deleteBody'), [
      { text: t('programs.detail.cancel'), style: 'cancel' },
      {
        text: t('programs.detail.delete'),
        style: 'destructive',
        onPress: () =>
          act(async () => {
            const ok = await enqueue(() => repos.programs.remove(p.id));
            if (ok) router.back();
            return ok;
          }),
      },
    ]);

  return (
    <>
      {header}
      <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.content} scrollEnabled={!dragging}>
        <Card>
          <View style={[styles.colorBar, { backgroundColor: p.color }]} />
          {p.isCurrent ? (
            <IconLabel icon="star" iconColor={p.color} bold iconSize={16}>
              {t('programs.current')}
            </IconLabel>
          ) : null}
          <AppText variant="title">{p.name}</AppText>
          {p.description ? <AppText>{p.description}</AppText> : null}
          <ProgramSummary program={p} />
          {archived ? <ErrorText>{t('programs.detail.archivedNote')}</ErrorText> : null}
          {!archived ? (
            <View style={styles.row}>
              <Button
                label={p.isCurrent ? t('programs.detail.stopCurrent') : t('programs.detail.makeCurrent')}
                variant={p.isCurrent ? 'secondary' : 'primary'}
                icon={p.isCurrent ? undefined : <Icon name="star" size={20} color={theme.onPrimary} />}
                disabled={busy}
                onPress={() => act(() => run(() => repos.programs.setCurrent(p.isCurrent ? null : p.id)))}
              />
            </View>
          ) : null}
          <View style={styles.row}>
            <Button
              label={t('programs.detail.editDetails')}
              variant="secondary"
              icon={<Icon name="edit" size={18} color={theme.text} />}
              onPress={() => router.push({ pathname: '/program/form', params: { id: p.id } })}
            />
          </View>
          <SaveIndicator
            status={saveStatus}
            labels={{ saving: t('common.saving'), saved: t('common.saved'), error: t('programs.detail.actionFailed') }}
          />
          {failed ? <ErrorText>{t('programs.detail.actionFailed')}</ErrorText> : null}
        </Card>

        <IconLabel icon="calendar" variant="heading">{t('programs.detail.daysTitle')}</IconLabel>
        {visibleDays.length === 0 ? <AppText variant="muted">{t('programs.days.empty')}</AppText> : null}
        {visibleDays.length > 1 ? <AppText variant="muted" style={{ fontSize: 13 }}>{t('programs.days.dragHint')}</AppText> : null}
        <ReorderableDays
          days={visibleDays}
          onReorder={reorderDays}
          onDelete={deleteDay}
          onDragChange={onDragChange}
          renderCard={(d, i) => (
            <DayCard
              day={d}
              index={i}
              isLast={i === visibleDays.length - 1}
              color={p.color}
              onMove={(dir) => {
                applyPending();
                moveDay(d.id, dir);
              }}
            />
          )}
        />
        <View style={styles.row}>
          <Button label={t('programs.days.addTraining')} disabled={busy} onPress={() => newDay(false)} />
          <Button label={t('programs.days.addRest')} variant="secondary" disabled={busy} onPress={() => newDay(true)} />
        </View>
        {p.days.some((d) => !d.isRest && d.exercises.some((e) => e.targetWeightKg !== null)) ? (
          <AppText variant="muted" style={{ fontSize: 13 }}>{t('programs.days.plannedVolumeHint')}</AppText>
        ) : null}

        <View style={[styles.row, { marginTop: 16 }]}>
          <Button label={t('programs.detail.duplicate')} variant="secondary" disabled={busy} onPress={duplicate} />
          <Button
            label={archived ? t('programs.detail.restore') : t('programs.detail.archive')}
            variant="secondary"
            disabled={busy}
            onPress={() => act(() => run(() => repos.programs.setArchived(p.id, !archived)))}
          />
        </View>
        <View style={styles.row}>
          <Button label={t('programs.detail.delete')} variant="secondary" disabled={busy} onPress={confirmDelete} />
        </View>
      </ScrollView>
      <Snackbar content={snack} onHide={hideSnack} />
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 12, gap: 10, paddingBottom: 40 },
  row: { flexDirection: 'row', gap: 10 },
  colorBar: { height: 6, borderRadius: 3 },
  dayCard: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingStart: 10, minHeight: 72 },
  dayMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  dayIndex: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dayButtons: { gap: 6, padding: 6 },
  icon: { width: 40, height: 36, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
