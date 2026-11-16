import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GreetingState } from '@/domain/onboarding';
import type { Sex } from '@/domain/nutrition';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { FadeIn } from '../motion';
import { space } from '../theme';

/** Text-only, once-a-day welcome: one large line with the user's name and a start button. */
export function DailyGreeting({
  state,
  variant,
  name,
  sex,
  onStart,
}: {
  state: GreetingState;
  variant: number;
  name: string | null;
  sex: Sex | null;
  onStart: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // Arabic lines are written per gender; English uses the same lines for both.
  const line = t(`greeting.${sex ?? 'male'}.${state}.${variant}`, { name: name ?? t('greeting.friend') });
  return (
    <View style={[styles.fill, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xxl }]}>
      <View style={styles.center}>
        <FadeIn slide={10} duration={600}>
          <AppText style={styles.line} accessibilityRole="header">
            {line}
          </AppText>
        </FadeIn>
      </View>
      <FadeIn delay={400} duration={400} style={styles.row}>
        <Button size="lg" label={t('greeting.start')} onPress={onStart} />
      </FadeIn>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, paddingHorizontal: space.xxl },
  center: { flex: 1, justifyContent: 'center' },
  line: { fontSize: 36, lineHeight: 56, fontWeight: '800' },
  row: { flexDirection: 'row' },
});
