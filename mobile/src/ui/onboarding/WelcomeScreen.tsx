import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '../AppText';
import { FadeIn } from '../motion';
import { space } from '../theme';

// Timing of the first-launch welcome (ms). Change here only.
/** Total time on screen before moving to the profile form (no button). */
export const WELCOME_TOTAL_MS = 3500;
/** Fade-in of each line ("مرحبا", then the subtitle). */
export const WELCOME_FADE_MS = 700;
/** The subtitle starts fading in this long after the title. */
export const WELCOME_SUBTITLE_DELAY_MS = 800;
/** Small upward slide of the title while it fades in (dp). */
const WELCOME_TITLE_SLIDE = 6;

export function WelcomeScreen({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  useEffect(() => {
    const timer = setTimeout(onDone, WELCOME_TOTAL_MS);
    return () => clearTimeout(timer);
  }, [onDone]);
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <FadeIn duration={WELCOME_FADE_MS} slide={WELCOME_TITLE_SLIDE}>
        <AppText style={styles.hello} accessibilityRole="header">
          {t('onboarding.hello')}
        </AppText>
      </FadeIn>
      <FadeIn delay={WELCOME_SUBTITLE_DELAY_MS} duration={WELCOME_FADE_MS}>
        <AppText variant="muted" style={styles.sub}>
          {t('onboarding.helloSub')}
        </AppText>
      </FadeIn>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.sm },
  hello: { fontSize: 72, lineHeight: 108, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: 18, lineHeight: 28, textAlign: 'center' },
});
