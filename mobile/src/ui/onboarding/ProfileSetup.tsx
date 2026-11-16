import { useEffect, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WeightUnit } from '@/data';
import { ACTIVITY_LEVELS, NUTRITION_GOALS, SEXES } from '@/domain/nutrition';
import { ageFrom, PROFILE_LIMITS, validateOnboarding, type OnboardingError, type OnboardingForm } from '@/domain/profile';
import { formatWeightValue, typedWeightToKg } from '@/domain/sets';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useSettings } from '@/state/SettingsContext';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { ErrorText } from '../ErrorText';
import { FadeIn } from '../motion';
import { TextField } from '../TextField';
import { space } from '../theme';

/**
 * Mandatory profile creation (first launch, and once for existing users after the update).
 * There is no back or skip: the only way on is a valid save. Existing data is prefilled.
 */
export function ProfileSetup({ onSaved }: { onSaved: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { language, setLanguage } = useAppLocale();
  const { settings, update } = useSettings();
  const saved = settings.profile;
  const [unit, setUnit] = useState<WeightUnit>(settings.weightUnit);
  const [form, setForm] = useState<OnboardingForm>(() => ({
    name: saved.name ?? '',
    sex: saved.sex,
    age: saved.birthYear === null ? '' : String(ageFrom(saved.birthYear, Date.now())),
    heightCm: saved.heightCm === null ? '' : String(saved.heightCm),
    bodyWeight: saved.bodyWeightKg === null ? '' : formatWeightValue(saved.bodyWeightKg, settings.weightUnit),
    goal: settings.nutrition.goal,
    activity: settings.nutrition.activity,
  }));
  const [errors, setErrors] = useState<OnboardingError[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const set = (patch: Partial<OnboardingForm>) => setForm((f) => ({ ...f, ...patch }));

  // Room to scroll the lower fields above the keyboard on every phone.
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const params = {
    name: PROFILE_LIMITS.nameMax,
    minAge: PROFILE_LIMITS.minAge,
    maxAge: PROFILE_LIMITS.maxAge,
    hMin: PROFILE_LIMITS.heightCm[0],
    hMax: PROFILE_LIMITS.heightCm[1],
    wMin: formatWeightValue(PROFILE_LIMITS.bodyWeightKg[0], unit),
    wMax: formatWeightValue(PROFILE_LIMITS.bodyWeightKg[1], unit),
    unit,
  };
  const err = (...keys: OnboardingError[]) => {
    const e = keys.find((k) => errors.includes(k));
    return e ? t(`onboarding.errors.${e}`, params) : null;
  };

  /** Switching unit converts a typed weight, so the number on screen stays the same body weight. */
  const changeUnit = (next: WeightUnit) => {
    if (next === unit) return;
    const kg = typedWeightToKg(form.bodyWeight, saved.bodyWeightKg, unit);
    if (kg !== null && !Number.isNaN(kg)) set({ bodyWeight: formatWeightValue(kg, next) });
    setUnit(next);
  };

  const save = async () => {
    if (saving) return;
    Keyboard.dismiss();
    const r = validateOnboarding(form, saved, unit, Date.now());
    if (!r.ok) {
      setErrors(r.errors);
      return;
    }
    setErrors([]);
    setSaveFailed(false);
    setSaving(true);
    // The profile is written last: it is what marks onboarding as done.
    if (unit !== settings.weightUnit) await update('weightUnit', unit);
    await update('nutrition', r.nutrition);
    const ok = await update('profile', (cur) => ({ ...r.profile, photoFile: cur.photoFile }));
    setSaving(false);
    if (ok) onSaved();
    else setSaveFailed(true); // stay here, form intact
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xxl + keyboard },
      ]}
    >
      <FadeIn slide={10} style={styles.gap}>
        <View style={styles.langRow}>
          <Chip label={t('settings.arabic')} selected={language === 'ar'} onPress={() => setLanguage('ar')} />
          <Chip label={t('settings.english')} selected={language === 'en'} onPress={() => setLanguage('en')} />
        </View>
        <AppText variant="titleLg" accessibilityRole="header">
          {t('onboarding.profileTitle')}
        </AppText>
        <AppText variant="muted">{t('onboarding.profileBody')}</AppText>

        <TextField
          label={t('onboarding.name')}
          value={form.name}
          onChangeText={(name) => set({ name })}
          maxLength={PROFILE_LIMITS.nameMax}
          autoComplete="name"
          textContentType="name"
          error={err('nameRequired', 'nameTooLong')}
        />

        <View style={styles.field}>
          <AppText variant="small">{t('onboarding.sex')}</AppText>
          <View style={styles.wrap}>
            {SEXES.map((s) => (
              <Chip key={s} label={t(`profile.sexes.${s}`)} selected={form.sex === s} onPress={() => set({ sex: s })} />
            ))}
          </View>
          {err('sexRequired') ? <ErrorText>{err('sexRequired')}</ErrorText> : null}
        </View>

        <TextField
          label={t('onboarding.age')}
          value={form.age}
          onChangeText={(age) => set({ age })}
          keyboardType="number-pad"
          maxLength={3}
          error={err('ageRequired', 'age')}
        />
        <TextField
          label={t('onboarding.height')}
          value={form.heightCm}
          onChangeText={(heightCm) => set({ heightCm })}
          keyboardType="decimal-pad"
          maxLength={5}
          error={err('heightRequired', 'height')}
        />
        <View style={styles.field}>
          <TextField
            label={t('onboarding.weight', { unit })}
            value={form.bodyWeight}
            onChangeText={(bodyWeight) => set({ bodyWeight })}
            keyboardType="decimal-pad"
            maxLength={6}
            error={err('weightRequired', 'bodyWeight')}
          />
          <View style={styles.wrap}>
            {(['kg', 'lb'] as const).map((u) => (
              <Chip key={u} label={t(`settings.${u}`)} selected={unit === u} onPress={() => changeUnit(u)} />
            ))}
          </View>
        </View>

        <View style={styles.optional}>
          <AppText variant="heading">{t('onboarding.optionalTitle')}</AppText>
          <AppText variant="muted">{t('onboarding.optionalBody')}</AppText>
        </View>
        <View style={styles.field}>
          <AppText variant="small">{t('nutrition.goalTitle')}</AppText>
          <View style={styles.wrap}>
            {NUTRITION_GOALS.map((g) => (
              <Chip
                key={g}
                label={t(`nutrition.goals.${g}`)}
                selected={form.goal === g}
                onPress={() => set({ goal: form.goal === g ? null : g })}
              />
            ))}
          </View>
        </View>
        <View style={styles.field}>
          <AppText variant="small">{t('nutrition.activityTitle')}</AppText>
          <View style={styles.wrap}>
            {ACTIVITY_LEVELS.map((a) => (
              <Chip
                key={a}
                label={t(`nutrition.activity.${a}`)}
                selected={form.activity === a}
                onPress={() => set({ activity: form.activity === a ? null : a })}
              />
            ))}
          </View>
        </View>

        {errors.length ? <ErrorText>{t('onboarding.fixErrors')}</ErrorText> : null}
        {saveFailed ? <ErrorText>{t('onboarding.saveFailed')}</ErrorText> : null}
        <View style={styles.row}>
          <Button size="lg" label={saving ? t('common.saving') : t('onboarding.save')} onPress={save} disabled={saving} />
        </View>
      </FadeIn>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg + 4 },
  gap: { gap: space.lg },
  langRow: { flexDirection: 'row', gap: space.sm, justifyContent: 'flex-end' },
  field: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  optional: { gap: space.xs, marginTop: space.sm },
  row: { flexDirection: 'row', marginTop: space.sm },
});
