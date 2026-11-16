import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from './FontText';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { Icon } from './Icon';
import { useTheme } from './theme';

export function LoadingState() {
  const theme = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: theme.bg }]}>
      <ActivityIndicator size="large" color={theme.primary} />
    </View>
  );
}

/** User-friendly error with a retry action. Never shows raw technical messages. */
export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.wrap, { backgroundColor: theme.bg }]}>
      <View style={[styles.badge, { backgroundColor: theme.primaryMuted }]}>
        <Icon name="alert" size={34} color={theme.danger} />
      </View>
      <Text style={[styles.title, { color: theme.text }]}>{t('common.errorTitle')}</Text>
      <Text style={[styles.body, { color: theme.textMuted }]}>{message ?? t('common.errorBody')}</Text>
      {onRetry ? (
        <View style={styles.action}>
          <Button label={t('common.retry')} onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  badge: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  title: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 15, textAlign: 'center' },
  action: { marginTop: 12, alignSelf: 'stretch', flexDirection: 'row' },
});
