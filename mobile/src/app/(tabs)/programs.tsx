import { memo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Program } from '@/data';
import { usePrograms } from '@/state/usePrograms';
import { ActiveWorkoutBanner } from '@/ui/ActiveWorkoutBanner';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { EmptyState } from '@/ui/EmptyState';
import { Icon } from '@/ui/Icon';
import { IconLabel } from '@/ui/IconLabel';
import { ProgramSummary } from '@/ui/ProgramSummary';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { useTheme } from '@/ui/theme';

const ProgramCard = memo(function ProgramCard({ program: p }: { program: Program }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/program/[id]', params: { id: p.id } })}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: p.isCurrent ? p.color : theme.border,
          borderWidth: p.isCurrent ? 2 : 1,
          opacity: pressed ? 0.7 : p.status === 'archived' ? 0.65 : 1,
        },
      ]}
    >
      <View style={[styles.stripe, { backgroundColor: p.color }]} />
      <View style={styles.cardBody}>
        {p.isCurrent ? (
          <IconLabel icon="star" iconColor={p.color} bold iconSize={16}>
            {t('programs.current')}
          </IconLabel>
        ) : null}
        <AppText variant="title" numberOfLines={2}>{p.name}</AppText>
        {p.description ? <AppText variant="muted" numberOfLines={1}>{p.description}</AppText> : null}
        <ProgramSummary program={p} />
      </View>
    </Pressable>
  );
});

export default function ProgramsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { state, reload } = usePrograms();
  const [showArchived, setShowArchived] = useState(false);

  let body;
  if (state.status === 'loading') body = <LoadingState />;
  else if (state.status === 'error') body = <ErrorState onRetry={reload} />;
  else if (state.programs.length === 0)
    body = (
      <View style={styles.fill}>
        <EmptyState icon="programs" title={t('programs.emptyTitle')} body={t('programs.emptyBody')} />
        <View style={styles.emptyAction}>
          <Button label={t('programs.newProgram')} onPress={() => router.push('/program/form')} />
        </View>
      </View>
    );
  else {
    const active = state.programs.filter((p) => p.status === 'active');
    const archived = state.programs.filter((p) => p.status === 'archived');
    body = (
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.row}>
          <Button
            label={t('programs.newProgram')}
            size="lg"
            icon={<Icon name="plus" size={22} strokeWidth={2.4} color={theme.onPrimary} />}
            onPress={() => router.push('/program/form')}
          />
        </View>
        {active.map((p) => (
          <ProgramCard key={p.id} program={p} />
        ))}
        {archived.length > 0 ? (
          <>
            <View style={styles.wrapRow}>
              <Chip
                icon={showArchived ? 'chevronUp' : 'chevronDown'}
                label={showArchived ? t('programs.hideArchived') : t('programs.showArchived', { count: archived.length })}
                selected={false}
                onPress={() => setShowArchived((x) => !x)}
              />
            </View>
            {showArchived ? archived.map((p) => <ProgramCard key={p.id} program={p} />) : null}
          </>
        ) : null}
      </ScrollView>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: theme.bg }]}>
      <ActiveWorkoutBanner />
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  row: { flexDirection: 'row' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emptyAction: { flexDirection: 'row', paddingHorizontal: 32, paddingBottom: 32 },
  card: { flexDirection: 'row', borderRadius: 16, overflow: 'hidden', minHeight: 84 },
  stripe: { width: 10 },
  cardBody: { flex: 1, padding: 14, gap: 4 },
});
