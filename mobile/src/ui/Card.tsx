import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from './AppText';
import { radius, space, useTheme } from './theme';

type Props = {
  children?: ReactNode;
  /** Tighter padding for dense in-workout cards (fits set rows on 360dp phones). */
  compact?: boolean;
  /** Raised surface, for a card that should stand out from its neighbours. */
  elevated?: boolean;
  /** Optional heading row; `icon` sits at its start edge. */
  title?: string;
  icon?: ReactNode;
  /** Brand-red outline for the one card that should catch the eye (e.g. today's workout). */
  accent?: boolean;
};

export function Card({ children, compact = false, elevated = false, title, icon, accent = false }: Props) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.card,
        compact && styles.compact,
        {
          backgroundColor: elevated ? theme.surfaceRaised : theme.surface,
          borderColor: accent ? theme.primary : theme.border,
          borderWidth: accent ? 2 : 1,
        },
      ]}
    >
      {title ? (
        <View style={styles.head}>
          {icon}
          <AppText variant="heading" style={styles.flex}>
            {title}
          </AppText>
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: space.lg, gap: space.md },
  compact: { padding: 10, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
});
