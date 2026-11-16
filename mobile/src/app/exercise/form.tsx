import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { repos } from '@/data';
import { newId } from '@/data/ids';
import { DIFFICULTIES, EQUIPMENT, MOVEMENTS, MUSCLES } from '@/domain/catalog';
import {
  NAME_MAX,
  validateCustomExercise,
  type CustomExerciseError,
  type CustomExerciseInput,
} from '@/domain/customExercise';
import { useExercise } from '@/state/useExercise';
import { useExercises } from '@/state/useExercises';
import { AppText } from '@/ui/AppText';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { EmptyState } from '@/ui/EmptyState';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

const EMPTY_INPUT: CustomExerciseInput = {
  name: '',
  primaryMuscle: null,
  secondaryMuscles: [],
  equipment: null,
  movement: 'compound',
  difficulty: 'beginner',
  description: '',
  notes: '',
};

function Section({ title, hint, error, children }: { title: string; hint?: string; error?: string | null; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <AppText variant="muted">{title}</AppText>
      {hint ? <AppText variant="muted" style={{ fontSize: 13 }}>{hint}</AppText> : null}
      <View style={styles.wrapRow}>{children}</View>
      {error ? <ErrorText>{error}</ErrorText> : null}
    </View>
  );
}

export default function ExerciseFormScreen() {
  const { id: editId } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!editId;
  const { t } = useTranslation();
  const theme = useTheme();

  // The id is fixed when the form opens, so repeated saves (double tap, retry) upsert one record.
  const [draftId] = useState(() => editId ?? newId());
  const [input, setInput] = useState<CustomExerciseInput>(EMPTY_INPUT);
  const [errors, setErrors] = useState<CustomExerciseError[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const library = useExercises();
  const existing = useExercise(editId);
  const prefilled = useRef(false);

  useEffect(() => {
    if (!isEdit || prefilled.current || existing.state.status !== 'ready') return;
    const e = existing.state.exercise;
    prefilled.current = true;
    setInput({
      name: e.nameEn,
      primaryMuscle: e.primaryMuscle,
      secondaryMuscles: e.secondaryMuscles,
      equipment: e.equipment,
      movement: e.movement,
      difficulty: e.difficulty,
      description: e.descriptionEn ?? '',
      notes: e.notes ?? '',
    });
  }, [isEdit, existing.state]);

  const title = isEdit ? t('exercise.editTitle') : t('exercise.newTitle');
  const header = <Stack.Screen options={{ title }} />;

  if (library.state.status === 'loading' || (isEdit && existing.state.status === 'loading')) {
    return <>{header}<LoadingState /></>;
  }
  if (library.state.status === 'error') return <>{header}<ErrorState onRetry={library.reload} /></>;
  if (isEdit && existing.state.status === 'error') return <>{header}<ErrorState onRetry={existing.reload} /></>;
  if (
    isEdit &&
    (existing.state.status === 'notFound' ||
      existing.state.status === 'deleted' ||
      (existing.state.status === 'ready' && !existing.state.exercise.isCustom))
  ) {
    return <>{header}<EmptyState icon="lock" title={t('exercise.notFoundTitle')} body={t('exercise.defaultReadOnly')} /></>;
  }

  const allExercises = library.state.status === 'ready' ? library.state.exercises : [];

  const update = (patch: Partial<CustomExerciseInput>) => {
    const next = { ...input, ...patch };
    setInput(next);
    // After the first save attempt, re-validate live so errors clear as the user fixes them.
    if (submitted) {
      const r = validateCustomExercise(next, allExercises, draftId);
      setErrors(r.ok ? [] : r.errors);
    }
  };

  const err = (code: CustomExerciseError) => (errors.includes(code) ? t(`exercise.errors.${code}`) : null);
  const nameError = err('nameRequired') ?? err('nameTooLong') ?? err('nameDuplicate');

  const save = async () => {
    if (saving) return;
    setSubmitted(true);
    setSaveFailed(false);
    const r = validateCustomExercise(input, allExercises, draftId);
    if (!r.ok) {
      setErrors(r.errors);
      return;
    }
    setErrors([]);
    setSaving(true);
    try {
      await repos.exercises.saveCustom(draftId, r.value);
      if (isEdit) router.back();
      else router.replace({ pathname: '/exercise/[id]', params: { id: draftId } });
    } catch (e) {
      console.warn('Save failed', e);
      setSaveFailed(true);
      setSaving(false);
    }
  };

  const toggleSecondary = (m: (typeof MUSCLES)[number]) =>
    update({
      secondaryMuscles: input.secondaryMuscles.includes(m)
        ? input.secondaryMuscles.filter((x) => x !== m)
        : [...input.secondaryMuscles, m],
    });

  return (
    <>
      {header}
      <KeyboardAvoidingView style={[styles.fill, { backgroundColor: theme.bg }]} behavior="height">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TextField
            label={t('exercise.name')}
            placeholder={t('exercise.namePlaceholder')}
            value={input.name}
            onChangeText={(name) => update({ name })}
            maxLength={NAME_MAX + 10}
            error={nameError}
          />

          <Section title={t('exercise.primaryMuscle')} error={err('primaryRequired')}>
            {MUSCLES.map((m) => (
              <Chip
                key={m}
                label={t(`muscles.${m}`)}
                selected={input.primaryMuscle === m}
                onPress={() =>
                  update({ primaryMuscle: m, secondaryMuscles: input.secondaryMuscles.filter((x) => x !== m) })
                }
              />
            ))}
          </Section>

          <Section title={t('exercise.secondaryMuscles')} hint={t('exercise.secondaryHint')}>
            {MUSCLES.filter((m) => m !== input.primaryMuscle).map((m) => (
              <Chip key={m} label={t(`muscles.${m}`)} selected={input.secondaryMuscles.includes(m)} onPress={() => toggleSecondary(m)} />
            ))}
          </Section>

          <Section title={t('exercise.equipment')} error={err('equipmentRequired')}>
            {EQUIPMENT.map((v) => (
              <Chip key={v} label={t(`equipment.${v}`)} selected={input.equipment === v} onPress={() => update({ equipment: v })} />
            ))}
          </Section>

          <Section title={t('exercise.movement')}>
            {MOVEMENTS.map((v) => (
              <Chip key={v} label={t(`movement.${v}`)} selected={input.movement === v} onPress={() => update({ movement: v })} />
            ))}
          </Section>

          <Section title={t('exercise.difficulty')}>
            {DIFFICULTIES.map((v) => (
              <Chip key={v} label={t(`difficulty.${v}`)} selected={input.difficulty === v} onPress={() => update({ difficulty: v })} />
            ))}
          </Section>

          <TextField
            label={t('exercise.description')}
            placeholder={t('exercise.descriptionPlaceholder')}
            value={input.description}
            onChangeText={(description) => update({ description })}
            multiline
          />
          <TextField
            label={t('exercise.notes')}
            placeholder={t('exercise.notesPlaceholder')}
            value={input.notes}
            onChangeText={(notes) => update({ notes })}
            multiline
            error={err('textTooLong')}
          />
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.border, backgroundColor: theme.surface }]}>
          {saveFailed ? <ErrorText>{t('exercise.saveFailed')}</ErrorText> : null}
          <View style={styles.row}>
            <Button label={saving ? t('exercise.saving') : t('exercise.save')} onPress={save} disabled={saving} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 16, gap: 18, paddingBottom: 32 },
  section: { gap: 6 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footer: { padding: 12, borderTopWidth: 1, gap: 8 },
  row: { flexDirection: 'row' },
});
