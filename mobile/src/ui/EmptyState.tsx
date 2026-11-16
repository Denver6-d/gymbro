import { StyleSheet, View } from 'react-native';
import { Text } from './FontText';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { useTheme } from './theme';

export function EmptyState({ icon, title, body }: { icon: IconName; title: string; body?: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: theme.bg }]}>
      <View style={[styles.badge, { backgroundColor: theme.primaryMuted }]}>
        <Icon name={icon} size={34} color={theme.primary} />
      </View>
      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      {body ? <Text style={[styles.body, { color: theme.textMuted }]}>{body}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  badge: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
});
