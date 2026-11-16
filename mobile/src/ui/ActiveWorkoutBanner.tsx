import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './FontText';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useActiveWorkout } from '@/state/ActiveWorkoutContext';
import { ElapsedTimer } from './ElapsedTimer';
import { TOUCH, useTheme } from './theme';

/** Shown on other tabs while a workout is in progress: one tap back to it. */
export function ActiveWorkoutBanner({ inset = true }: { inset?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { state } = useActiveWorkout();
  if (state.status !== 'ready' || !state.workout) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate('/workout')}
      style={({ pressed }) => [
        styles.banner,
        inset && styles.inset,
        { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={styles.text}>
        <Text style={[styles.title, { color: theme.onPrimary }]}>{t('workout.bannerTitle')}</Text>
        <ElapsedTimer workout={state.workout} style={{ color: theme.onPrimary, fontSize: 16 }} />
      </View>
      <Text style={[styles.action, { color: theme.onPrimary }]}>{t('workout.bannerAction')} ›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH + 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 12,
  },
  inset: { marginHorizontal: 16, marginTop: 12 },
  text: { flex: 1 },
  title: { fontSize: 15, fontWeight: '700' },
  action: { fontSize: 17, fontWeight: '700' },
});
