import { memo, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { haptics } from '../haptics';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);
import { Text } from '../FontText';
import { useTranslation } from 'react-i18next';
import type { SetPatch, WeightUnit, WorkoutSet } from '@/data';
import {
  completionError,
  formatWeightValue,
  MAX_REPS,
  nextSetType,
  parseNumber,
  typedWeightToKg,
  UNUSUAL_REPS,
  validateReps,
  validateWeightKg,
  weightStep,
  type CompleteError,
} from '@/domain/sets';
import { unitToKg } from '@/domain/units';
import { AppText } from '../AppText';
import { Icon } from '../Icon';
import { useTheme } from '../theme';
import { NumberStepper } from './NumberStepper';

type Props = {
  set: WorkoutSet;
  label: string;
  /** e.g. "60×12" from last session at this position, or null. */
  previous: string | null;
  unit: WeightUnit;
  onUpdate: (setId: string, patch: SetPatch) => void;
  onDelete: (setId: string) => void;
};

const roundKg = (kg: number) => Math.round(kg * 10000) / 10000;

export const SetRow = memo(function SetRow({ set, label, previous, unit, onUpdate, onDelete }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const weightText = set.weightKg === null ? '' : formatWeightValue(set.weightKg, unit);
  const repsText = set.reps === null ? '' : String(set.reps);

  // Local text while typing; re-synced whenever the saved value (or unit) changes.
  const [wText, setWText] = useState(weightText);
  const [rText, setRText] = useState(repsText);
  const [error, setError] = useState<CompleteError | null>(null);
  const [pendingReps, setPendingReps] = useState<number | null>(null);
  /** Set when the unusual-reps question came from ✓: "Keep" must then also complete the set. */
  const [pendingComplete, setPendingComplete] = useState<{ weightKg: number | null } | null>(null);
  useEffect(() => setWText(weightText), [weightText]);
  useEffect(() => setRText(repsText), [repsText]);

  const saveWeight = (kg: number | null) => {
    if (kg !== null) {
      const err = validateWeightKg(kg);
      if (err) return setError(err);
    } else if (set.isCompleted) {
      return setError('weightMissing');
    }
    setError(null);
    if (kg !== set.weightKg) onUpdate(set.id, { weightKg: kg === null ? null : roundKg(kg) });
  };

  const saveReps = (reps: number | null, confirmed = false) => {
    if (reps !== null) {
      const err = validateReps(reps);
      if (err) return setError(err);
      if (reps > UNUSUAL_REPS && !confirmed) {
        if (reps === pendingReps) return; // same question already showing (keep its ✓ intent)
        setPendingComplete(null); // asked from typing, not from ✓
        setPendingReps(reps); // ask inline, no popup
        return;
      }
    } else if (set.isCompleted) {
      return setError('repsMissing');
    }
    setError(null);
    setPendingReps(null);
    if (reps !== set.reps) onUpdate(set.id, { reps });
  };

  const commitWeight = () => {
    const kg = typedWeightToKg(wText, set.weightKg, unit);
    if (kg !== null && Number.isNaN(kg)) return setError('invalid');
    saveWeight(kg);
  };

  const commitReps = () => {
    const v = parseNumber(rText);
    if (v !== null && Number.isNaN(v)) return setError('invalid');
    saveReps(v);
  };

  // SPEC §17: some exits never blur the input — the app going to the background, or the row
  // being removed while focused (leaving edit mode, opening "finish"). Save what was typed then.
  // Only text that differs from the saved value is written, so a normal unmount writes nothing.
  const flushRef = useRef<() => void>(() => undefined);
  flushRef.current = () => {
    if (wText !== weightText) commitWeight();
    if (rText !== repsText) commitReps();
  };
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') flushRef.current();
    });
    return () => {
      sub.remove();
      flushRef.current();
    };
  }, []);

  const stepWeight = (dir: 1 | -1) => {
    const shown = parseNumber(wText);
    const base = shown === null || Number.isNaN(shown) ? 0 : shown;
    const next = Math.max(0, Math.round((base + dir * weightStep(unit)) * 100) / 100);
    setWText(String(next));
    saveWeight(unitToKg(next, unit));
  };

  const stepReps = (dir: 1 | -1) => {
    const shown = parseNumber(rText);
    const base = shown === null || Number.isNaN(shown) ? 0 : Math.round(shown);
    const next = Math.min(MAX_REPS, Math.max(1, base + dir));
    setRText(String(next));
    saveReps(next, true); // stepping one at a time is deliberate; no extra confirmation
  };

  const toggleComplete = () => {
    if (set.isCompleted) {
      haptics.tap();
      return onUpdate(set.id, { isCompleted: false });
    }
    // Use what is on screen right now, even if the field has not been blurred yet.
    const r = parseNumber(rText);
    const candidate = { weightKg: typedWeightToKg(wText, set.weightKg, unit), reps: r };
    const err = completionError(candidate);
    if (err) {
      haptics.warning();
      return setError(err);
    }
    if (candidate.reps !== null && candidate.reps > UNUSUAL_REPS && candidate.reps !== set.reps) {
      setPendingComplete({ weightKg: candidate.weightKg });
      return setPendingReps(candidate.reps);
    }
    setError(null);
    haptics.success();
    onUpdate(set.id, { weightKg: candidate.weightKg, reps: candidate.reps, isCompleted: true });
  };

  const done = set.isCompleted;
  // ✓ pops (1 → 1.18 → 1, ~0.3 s) when the set BECOMES completed — not on mount, not on undo.
  const pop = useSharedValue(1);
  const wasDone = useRef(done);
  useEffect(() => {
    if (done && !wasDone.current) {
      pop.value = withSequence(
        withTiming(1.18, { duration: 120, reduceMotion: ReduceMotion.System }),
        withTiming(1, { duration: 180, reduceMotion: ReduceMotion.System }),
      );
    }
    wasDone.current = done;
  }, [done, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <View style={[styles.wrap, { backgroundColor: done ? theme.success + '22' : 'transparent', borderColor: theme.border }]}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(`workout.sets.types.${set.setType}`)}
          onPress={() => onUpdate(set.id, { setType: nextSetType(set.setType) })}
          style={[styles.badge, { backgroundColor: set.setType === 'working' ? theme.surfaceRaised : theme.primaryMuted, borderColor: theme.border }]}
          hitSlop={6}
        >
          <Text style={[styles.badgeText, { color: theme.text }]}>{label}</Text>
        </Pressable>
        <AppText variant="muted" style={styles.prev} numberOfLines={1}>
          {previous ? `${t('workout.sets.previous')}: ${previous}` : ''}
        </AppText>
        <Pressable accessibilityRole="button" accessibilityLabel={t('workout.sets.delete')} onPress={() => onDelete(set.id)} style={styles.del} hitSlop={8}>
          <Icon name="close" size={18} color={theme.textMuted} />
        </Pressable>
      </View>

      <View style={styles.bottom}>
        <NumberStepper
          text={wText}
          onChangeText={setWText}
          onCommit={commitWeight}
          onDecrease={() => stepWeight(-1)}
          onIncrease={() => stepWeight(1)}
          caption={unit}
          keyboardType="decimal-pad"
          error={!!error && ['weightMissing', 'negative', 'tooHeavy', 'invalid'].includes(error)}
          inputWidth={56}
          labels={{ decrease: t('workout.sets.decrease'), increase: t('workout.sets.increase') }}
        />
        <NumberStepper
          text={rText}
          onChangeText={setRText}
          onCommit={commitReps}
          onDecrease={() => stepReps(-1)}
          onIncrease={() => stepReps(1)}
          caption={t('workout.sets.reps')}
          keyboardType="number-pad"
          error={!!error && ['repsMissing', 'notInteger', 'tooFew', 'tooMany'].includes(error)}
          inputWidth={44}
          labels={{ decrease: t('workout.sets.decrease'), increase: t('workout.sets.increase') }}
        />
        <AnimatedPressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={done ? t('workout.sets.uncomplete') : t('workout.sets.complete')}
          onPress={toggleComplete}
          style={[
            styles.check,
            { backgroundColor: done ? theme.success : theme.surfaceRaised, borderColor: done ? theme.success : theme.border },
            popStyle,
          ]}
        >
          <Icon name="check" size={28} strokeWidth={3.2} color={done ? theme.onSuccess : theme.textMuted} />
        </AnimatedPressable>
      </View>

      {pendingReps !== null ? (
        <View style={styles.confirm}>
          <AppText style={{ flex: 1, color: theme.danger }}>{t('workout.sets.unusualReps', { reps: pendingReps })}</AppText>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              const reps = pendingReps;
              const complete = pendingComplete;
              setPendingReps(null);
              setPendingComplete(null);
              setError(null);
              // Asked after ✓ → keeping the reps also completes the set, as the user intended.
              onUpdate(set.id, complete ? { weightKg: complete.weightKg, reps, isCompleted: true } : { reps });
            }}
            style={[styles.confirmBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={{ color: theme.onPrimary, fontWeight: '700' }}>{t('workout.sets.keep')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setPendingReps(null);
              setPendingComplete(null);
              setRText(repsText);
            }}
            style={[styles.confirmBtn, { borderColor: theme.border, borderWidth: 1 }]}
          >
            <Text style={{ color: theme.text, fontWeight: '600' }}>{t('workout.sets.fix')}</Text>
          </Pressable>
        </View>
      ) : null}

      {error ? <AppText style={{ color: theme.danger }}>{t(`workout.sets.errors.${error}`)}</AppText> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 10, gap: 8, borderRadius: 10, paddingHorizontal: 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { minWidth: 40, height: 32, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { fontSize: 15, fontWeight: '800' },
  prev: { flex: 1, fontSize: 13 },
  del: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  bottom: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  // Same height as the steppers so the row reads as one line; the largest target in the row.
  check: { width: 48, height: 48, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  confirm: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  confirmBtn: { paddingHorizontal: 14, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
