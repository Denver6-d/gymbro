import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ageFrom, PROFILE_LIMITS, validateProfile, type ProfileError, type ProfileForm } from '@/domain/profile';
import { todayIso } from '@/domain/program';
import { formatWeightValue } from '@/domain/sets';
import * as ImagePicker from 'expo-image-picker';
import { deleteProfilePhoto, keepProfilePhoto } from '@/platform/files';
import { useSettings } from '@/state/SettingsContext';
import { AppText } from '@/ui/AppText';
import { IconLabel } from '@/ui/IconLabel';
import { ErrorText } from '@/ui/ErrorText';
import { Avatar } from '@/ui/Avatar';
import { Chip } from '@/ui/Chip';
import { SEXES } from '@/domain/nutrition';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { DateField } from '@/ui/DateField';
import { Screen } from '@/ui/Screen';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { settings, update, saveStatus } = useSettings();
  const unit = settings.weightUnit;
  const p = settings.profile;
  const [form, setForm] = useState<ProfileForm>(() => ({
    name: p.name ?? '',
    birthYear: p.birthYear === null ? '' : String(p.birthYear),
    heightCm: p.heightCm === null ? '' : String(p.heightCm),
    bodyWeight: p.bodyWeightKg === null ? '' : formatWeightValue(p.bodyWeightKg, unit),
    trainingSince: p.trainingSince,
    bio: p.bio ?? '',
    sex: p.sex,
  }));
  const [errors, setErrors] = useState<ProfileError[]>([]);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<ProfileForm>) => setForm((f) => ({ ...f, ...patch }));
  const err = (e: ProfileError) =>
    errors.includes(e)
      ? t(`profile.errors.${e}`, {
          ...PROFILE_LIMITS_TEXT,
          unit,
          wMin: formatWeightValue(PROFILE_LIMITS.bodyWeightKg[0], unit),
          wMax: formatWeightValue(PROFILE_LIMITS.bodyWeightKg[1], unit),
        })
      : null;

  const save = async () => {
    if (saving) return;
    Keyboard.dismiss();
    const r = validateProfile(form, p, unit, Date.now());
    if (!r.ok) return setErrors(r.errors);
    setErrors([]);
    setSaving(true);
    // Keep the photo as stored right now (it is saved on its own when picked).
    const ok = await update('profile', (cur) => ({ ...r.value, photoFile: cur.photoFile, completedAt: cur.completedAt }));
    setSaving(false);
    if (ok) router.back(); // on failure stay here with the error shown and the form intact
  };

  // The photo is saved as soon as it is picked or removed (independent of the form's Save).
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const pickPhoto = async () => {
    if (photoBusy) return;
    setPhotoError(false);
    setPhotoBusy(true);
    let kept: string | null = null;
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', allowsEditing: true, aspect: [1, 1], quality: 0.7 });
      if (!res.canceled && res.assets[0]) {
        const newName = await keepProfilePhoto(res.assets[0].uri);
        kept = newName;
        let old: string | null = null;
        const ok = await update('profile', (cur) => {
          old = cur.photoFile;
          return { ...cur, photoFile: newName };
        });
        if (ok) deleteProfilePhoto(old);
        else {
          deleteProfilePhoto(kept);
          setPhotoError(true);
        }
      }
    } catch (e) {
      console.warn('Photo pick failed', e);
      deleteProfilePhoto(kept);
      setPhotoError(true);
    }
    setPhotoBusy(false);
  };
  const removePhoto = async () => {
    let old: string | null = null;
    const ok = await update('profile', (cur) => {
      old = cur.photoFile;
      return { ...cur, photoFile: null };
    });
    if (ok) deleteProfilePhoto(old);
    else setPhotoError(true);
  };

  const by = Number(form.birthYear);
  const age = form.birthYear && Number.isInteger(by) ? ageFrom(by, Date.now()) : null;

  return (
    <>
      <Stack.Screen options={{ title: t('profile.title') }} />
      <Screen scroll>
        <Card>
          <View style={styles.photoRow}>
            <Avatar photoFile={settings.profile.photoFile} name={form.name || null} size={72} />
            <View style={styles.photoButtons}>
              <Button
                label={photoBusy ? t('common.saving') : settings.profile.photoFile ? t('profile.changePhoto') : t('profile.addPhoto')}
                variant="secondary"
                disabled={photoBusy}
                onPress={pickPhoto}
              />
              {settings.profile.photoFile ? (
                <Button label={t('profile.removePhoto')} variant="secondary" disabled={photoBusy} onPress={removePhoto} />
              ) : null}
            </View>
          </View>
          {photoError ? <ErrorText>{t('profile.photoError')}</ErrorText> : null}
        </Card>

        <Card>
          <AppText variant="muted">{t('profile.optionalNote')}</AppText>
          <TextField
            label={t('profile.name')}
            value={form.name}
            onChangeText={(name) => set({ name })}
            maxLength={PROFILE_LIMITS.nameMax}
            placeholder={t('profile.namePlaceholder')}
            error={err('nameTooLong') ?? err('nameRequired')}
          />
          <TextField
            label={t('profile.birthYear')}
            value={form.birthYear}
            onChangeText={(birthYear) => set({ birthYear })}
            keyboardType="number-pad"
            maxLength={4}
            error={err('birthYear') ?? err('birthYearRequired')}
          />
          {age !== null && age >= PROFILE_LIMITS.minAge && age <= PROFILE_LIMITS.maxAge ? (
            <AppText variant="muted">{t('profile.age', { age })}</AppText>
          ) : null}
          <TextField
            label={t('profile.height')}
            value={form.heightCm}
            onChangeText={(heightCm) => set({ heightCm })}
            keyboardType="decimal-pad"
            maxLength={5}
            error={err('height') ?? err('heightRequired')}
          />
          <TextField
            label={t('profile.bodyWeight', { unit })}
            value={form.bodyWeight}
            onChangeText={(bodyWeight) => set({ bodyWeight })}
            keyboardType="decimal-pad"
            maxLength={6}
            error={err('bodyWeight') ?? err('weightRequired')}
          />
          <View style={styles.field}>
            <AppText variant="muted">{t('profile.sex')}</AppText>
            <View style={styles.wrap}>
              {SEXES.map((s) => (
                <Chip key={s} label={t(`profile.sexes.${s}`)} selected={form.sex === s} onPress={() => set({ sex: form.sex === s ? null : s })} />
              ))}
            </View>
            {err('sexRequired') ? <ErrorText>{err('sexRequired')}</ErrorText> : null}
            <AppText variant="muted" style={styles.small}>{t('profile.sexHint')}</AppText>
          </View>
        </Card>

        <Card>
          <IconLabel icon="calendar" variant="heading">{t('profile.trainingSince')}</IconLabel>
          {form.trainingSince ? (
            <>
              <DateField label="" value={form.trainingSince} onChange={(trainingSince) => set({ trainingSince })} />
              <View style={styles.row}>
                <Button label={t('profile.clearDate')} variant="secondary" onPress={() => set({ trainingSince: null })} />
              </View>
            </>
          ) : (
            <View style={styles.row}>
              <Button label={t('profile.setDate')} variant="secondary" onPress={() => set({ trainingSince: todayIso() })} />
            </View>
          )}
          {err('trainingSince') ? <ErrorText>{err('trainingSince')}</ErrorText> : null}
        </Card>

        <Card>
          <TextField
            label={t('profile.bio')}
            value={form.bio}
            onChangeText={(bio) => set({ bio })}
            multiline
            maxLength={PROFILE_LIMITS.bioMax}
            placeholder={t('profile.bioPlaceholder')}
            error={err('bioTooLong')}
          />
        </Card>

        {saveStatus === 'error' ? <ErrorText>{t('common.saveError')}</ErrorText> : null}
        <View style={styles.row}>
          <Button label={saving ? t('common.saving') : t('profile.save')} onPress={save} disabled={saving || photoBusy} />
        </View>
      </Screen>
    </>
  );
}

const PROFILE_LIMITS_TEXT = {
  minAge: PROFILE_LIMITS.minAge,
  maxAge: PROFILE_LIMITS.maxAge,
  hMin: PROFILE_LIMITS.heightCm[0],
  hMax: PROFILE_LIMITS.heightCm[1],
  name: PROFILE_LIMITS.nameMax,
  bio: PROFILE_LIMITS.bioMax,
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  photoButtons: { flex: 1, gap: 8 },
  field: { gap: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  small: { fontSize: 13 },
});
