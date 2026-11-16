import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { FadeInUp, FadeOut, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import type { Workout } from '@/data';
import { exerciseName } from '@/domain/exerciseSearch';
import type { RecordEvent } from '@/domain/records';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useActiveWorkout } from '@/state/ActiveWorkoutContext';
import { useSettings } from '@/state/SettingsContext';
import { AppText } from '../AppText';
import { haptics } from '../haptics';
import { Icon } from '../Icon';
import { RecordBurst } from './RecordBurst';
import { recordImprovement, recordValue } from '../recordText';
import { useTheme } from '../theme';

const SHOW_MS = 5000;
const keyOf = (exerciseId: string, e: RecordEvent) => `${exerciseId}|${e.type}|${e.value}`;

/**
 * Encouraging message the moment a set beats a previous record (SPEC §10.4).
 * Records that already existed when the screen opened (e.g. after reopening the app) are
 * not announced again; ties and first-ever values never reach here (see domain/records).
 */
export function RecordToast({ workout }: { workout: Workout }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { settings } = useSettings();
  const { newRecords, recordsReady } = useActiveWorkout();
  const recordsOn = settings.notifications.records;
  const seen = useRef<Set<string> | null>(null);
  const [toast, setToast] = useState<{ exerciseId: string; events: RecordEvent[]; key: number } | null>(null);
  const shownCount = useRef(0);

  useEffect(() => {
    if (!recordsReady) return;
    const fresh: { exerciseId: string; events: RecordEvent[] }[] = [];
    const first = seen.current === null;
    if (first) seen.current = new Set();
    for (const [exerciseId, events] of Object.entries(newRecords)) {
      const unseen = events.filter((e) => !seen.current!.has(keyOf(exerciseId, e)));
      unseen.forEach((e) => seen.current!.add(keyOf(exerciseId, e)));
      if (unseen.length && !first) fresh.push({ exerciseId, events: unseen });
    }
    // Records are still marked as seen when the message is switched off, so turning it back
    // on never replays old ones. (The finish summary always lists them.)
    if (fresh.length && recordsOn) {
      shownCount.current += 1;
      setToast({ ...fresh[fresh.length - 1], key: shownCount.current });
      // A stronger tap than the set's own "success" (fired by the same ✓ press), so a record feels different.
      haptics.celebrate();
    }
  }, [newRecords, recordsReady, recordsOn]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  // Screen readers: announce explicitly (a live region is not reliably read when it first mounts).
  const toastKey = toast?.key;
  useEffect(() => {
    if (!toast) return;
    const ex = workout.exercises.find((e) => e.exerciseId === toast.exerciseId);
    AccessibilityInfo.announceForAccessibility(ex ? t('records.newTitle') + ': ' + exerciseName(ex, language) : t('records.newTitle'));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per toast
  }, [toastKey]);

  if (!toast) return null;
  const we = workout.exercises.find((e) => e.exerciseId === toast.exerciseId);
  const locale = localeTag(language);

  return (
    // Slides in from the top and fades out when dismissed. NOT keyed: a second record arriving
    // while one shows updates this card in place (no two cards overlapping during the fade).
    <Reanimated.View
      entering={FadeInUp.duration(250).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(200).reduceMotion(ReduceMotion.System)}
      style={styles.toast}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('records.dismiss')}
        onPress={() => setToast(null)}
        style={[styles.card, { backgroundColor: theme.surfaceRaised, borderColor: theme.primary }]}
      >
        {/* Keyed per record: each new record replays the badge pop and burst. */}
        <Reanimated.View
          key={toast.key}
          entering={ZoomIn.duration(300).delay(80).reduceMotion(ReduceMotion.System)}
          style={[styles.badge, { backgroundColor: theme.primaryMuted, borderColor: theme.primary }]}
        >
          <RecordBurst color={theme.primary} />
          <Icon name="trophy" size={24} color={theme.primary} />
        </Reanimated.View>
        <View style={styles.body}>
          <AppText variant="heading">{t('records.newTitle')}</AppText>
          {we ? <AppText style={{ fontWeight: '600' }}>{exerciseName(we, language)}</AppText> : null}
          {toast.events.map((e) => {
            const imp = recordImprovement(e, settings.weightUnit, locale);
            return (
              <AppText key={e.type}>
                {t(`records.types.${e.type}`)}: {recordValue(e, settings.weightUnit, locale)}
                {e.type === 'repsAtWeight' ? ` ${t('records.repsUnit')}` : ''}
                {imp ? <AppText style={{ color: theme.success }}>{`  ${imp.diff}`}</AppText> : null}
              </AppText>
            );
          })}
        </View>
      </Pressable>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  toast: { position: 'absolute', top: 8, start: 12, end: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 2,
    borderRadius: 14,
    padding: 14,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  badge: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
});
