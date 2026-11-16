import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from './theme';

export function Screen({ children, scroll = false }: { children: ReactNode; scroll?: boolean }) {
  const theme = useTheme();
  if (scroll) {
    return (
      <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.content}>
        {children}
      </ScrollView>
    );
  }
  return <View style={[styles.fill, styles.content, { backgroundColor: theme.bg }]}>{children}</View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 16, gap: 12 },
});
