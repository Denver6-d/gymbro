import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { repos } from '@/data';
import { newId } from '@/data/ids';
import { NAME_MAX } from '@/domain/customExercise';
import {
  DEFAULT_PROGRAM_COLOR,
  PROGRAM_COLORS,
  addMonths,
  normalizeProgramColor,
  todayIso,
  validateProgramDetails,
  type ProgramDetailsInput,
  type ProgramError,
} from '@/domain/program';
import { useProgram } from '@/state/usePrograms';
import { AppText } from '@/ui/AppText';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { DateField } from '@/ui/DateField';
import { EmptyState } from '@/ui/EmptyState';
import { Icon } from '@/ui/Icon';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

export default function ProgramFormScreen() {
  const { id: editId } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!editId;
  const { t } = useTranslation();
  const theme = useTheme();

  // Fixed when the form opens, so a double tap or retry saves one program, never two.
  const [draftId] = useState(() => editId ?? newId());
  const [input, setInput] = useState<ProgramDetailsInput>(() => ({
    name: '',
    description: '',
    color: DEFAULT_PROGRAM_COLOR,
    startDate: todayIso(),
    endDate: null,
  }));
  const [errors, setErrors] = useState<ProgramError[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const existing = useProgram(editId);
  const prefilled = useRef(false);
  useEffect(() => {
    if (!isEdit || prefilled.current || existing.state.status !== 'ready') return;
    const p = existing.state.program;
    prefilled.current = true;
    setInput({
      name: p.name,
      description: p.description ?? '',
      // An old palette colour shows as its current swatch (the old red → the brand red).
      color: normalizeProgramColor(p.color),
      startDate: p.startDate ?? todayIso(),
      endDate: p.endDate,
    });
  }, [isEdit, existing.state]);

  const header = <Stack.Screen options={{ title: isEdit ? t('programs.form.editTitle') : t('programs.form.newTitle') }} />;
  if (isEdit) {
    if (existing.state.status === 'loading') return <>{header}<LoadingState /></>;
    if (existing.state.status === 'error') return <>{header}<ErrorState onRetry={existing.reload} /></>;
    if (existing.state.status === 'notFound')
      return <>{header}<EmptyState icon="programs" title={t('programs.detail.notFoundTitle')} body={t('programs.detail.notFoundBody')} /></>;
  }

  const update = (patch: Partial<ProgramDetailsInput>) => {
    const next = { ...input, ...patch };
    setInput(next);
    if (submitted) {
      const r = validateProgramDetails(next);
      setErrors(r.ok ? [] : r.errors);
    }
  };
  const err = (code: ProgramError) => (errors.includes(code) ? t(`programs.form.errors.${code}`) : null);

  const save = async () => {
    if (saving) return;
    setSubmitted(true);
    setSaveFailed(false);
    const r = validateProgramDetails(input);
    if (!r.ok) return setErrors(r.errors);
    setErrors([]);
    setSaving(true);
    try {
      await repos.programs.saveDetails(draftId, r.value);
      if (isEdit) router.back();
      else router.replace({ pathname: '/program/[id]', params: { id: draftId } });
    } catch (e) {
      console.warn('Program save failed', e);
      setSaveFailed(true);
      setSaving(false);
    }
  };

  return (
    <>
      {header}
      <KeyboardAvoidingView style={[styles.fill, { backgroundColor: theme.bg }]} behavior="height">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TextField
            label={t('programs.form.name')}
            placeholder={t('programs.form.namePlaceholder')}
            value={input.name}
            onChangeText={(name) => update({ name })}
            maxLength={NAME_MAX + 10}
            error={err('nameRequired') ?? err('nameTooLong')}
          />
          <TextField
            label={t('programs.form.description')}
            placeholder={t('programs.form.descriptionPlaceholder')}
            value={input.description}
            onChangeText={(description) => update({ description })}
            multiline
            error={err('textTooLong')}
          />

          <View style={styles.section}>
            <AppText variant="muted">{t('programs.form.color')}</AppText>
            <View style={styles.wrapRow}>
              {PROGRAM_COLORS.map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: input.color === c }}
                  accessibilityLabel={c}
                  onPress={() => update({ color: c })}
                  style={[styles.swatch, { backgroundColor: c, borderColor: input.color === c ? theme.text : 'transparent' }]}
                >
                  {input.color === c ? <Icon name="check" size={20} strokeWidth={3} color="#FFFFFF" /> : null}
                </Pressable>
              ))}
            </View>
          </View>

          <DateField
            label={t('programs.form.startDate')}
            value={input.startDate ?? todayIso()}
            onChange={(startDate) => update({ startDate })}
          />

          {input.endDate ? (
            <>
              <DateField label={t('programs.form.endDate')} value={input.endDate} onChange={(endDate) => update({ endDate })} />
              <View style={styles.wrapRow}>
                <Chip icon="close" label={t('programs.form.removeEndDate')} selected={false} onPress={() => update({ endDate: null })} />
              </View>
            </>
          ) : (
            <View style={styles.section}>
              <AppText variant="muted">{`${t('programs.form.endDate')}: ${t('programs.form.noEndDate')}`}</AppText>
              <View style={styles.wrapRow}>
                <Chip
                  label={t('programs.form.setEndDate')}
                  selected={false}
                  onPress={() => update({ endDate: addMonths(input.startDate ?? todayIso(), 2) })}
                />
              </View>
            </View>
          )}
          {err('endBeforeStart') || err('invalidDate') ? (
            <ErrorText>{err('endBeforeStart') ?? err('invalidDate')}</ErrorText>
          ) : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.border, backgroundColor: theme.surface }]}>
          {saveFailed ? <ErrorText>{t('programs.form.saveFailed')}</ErrorText> : null}
          <View style={styles.row}>
            <Button label={saving ? t('programs.form.saving') : t('programs.form.save')} onPress={save} disabled={saving} />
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
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  footer: { padding: 12, borderTopWidth: 1, gap: 8 },
  row: { flexDirection: 'row' },
});
