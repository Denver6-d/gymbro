import { useMemo } from 'react';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { repos, type Exercise } from '@/data';
import { newId } from '@/data/ids';
import { DEFAULT_PLAN } from '@/domain/programPlan';
import { useActiveWorkout } from '@/state/ActiveWorkoutContext';
import { useSettings } from '@/state/SettingsContext';
import { queueProgramWrite } from '@/state/useProgramEditor';
import { useProgram } from '@/state/usePrograms';
import { EmptyState } from '@/ui/EmptyState';
import { ExercisePicker } from '@/ui/ExercisePicker';
import { LoadingState } from '@/ui/StatusViews';

/**
 * Exercise picker screen. Two targets:
 *  - default: the active workout (the Workout tab now uses a bottom sheet; this route stays valid)
 *  - with ?programId&dayId: a program day (planned exercises with default targets)
 */
export default function AddExercisesScreen() {
  const { programId, dayId } = useLocalSearchParams<{ programId?: string; dayId?: string }>();
  const dayMode = !!(programId && dayId);
  const { t } = useTranslation();
  const { settings } = useSettings();
  const { state: active, addExercises } = useActiveWorkout();
  const { state: prog } = useProgram(dayMode ? programId : undefined);

  const workout = active.status === 'ready' ? active.workout : null;
  const day = prog.status === 'ready' ? prog.program.days.find((d) => d.id === dayId) : undefined;
  const inTarget = useMemo(
    () => new Set((dayMode ? day?.exercises : workout?.exercises)?.map((e) => e.exerciseId) ?? []),
    [dayMode, day, workout],
  );

  const header = <Stack.Screen options={{ title: t('workout.picker.title'), presentation: 'modal' }} />;

  if (dayMode ? prog.status === 'loading' : active.status === 'loading') return <>{header}<LoadingState /></>;
  if (dayMode && !day) return <>{header}<EmptyState icon="programs" title={t('programs.days.notFound')} /></>;
  if (!dayMode && !workout) return <>{header}<EmptyState icon="dumbbell" title={t('workout.picker.noActive')} /></>;

  const addToDay = async (picked: Exercise[]) => {
    try {
      // Queued behind any pending day edits (reorder, rename…) made just before opening the picker.
      await queueProgramWrite(() =>
        repos.programs.addDayExercises(
          dayId as string,
          picked.map((exercise) => ({
            id: newId(),
            exercise,
            targetSets: DEFAULT_PLAN.targetSets,
            repMin: DEFAULT_PLAN.repMin,
            repMax: DEFAULT_PLAN.repMax,
            restSeconds: settings.defaultRestSeconds,
          })),
        ),
      );
      return true;
    } catch (e) {
      console.warn('Add to day failed', e);
      return false;
    }
  };

  return (
    <>
      {header}
      <ExercisePicker
        inTarget={inTarget}
        inLabel={dayMode ? t('programs.days.inDay') : t('workout.picker.inWorkout')}
        onConfirm={dayMode ? addToDay : addExercises}
        onDone={() => router.back()}
      />
    </>
  );
}
