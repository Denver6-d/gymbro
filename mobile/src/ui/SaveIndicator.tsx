import type { SaveStatus } from '@/state/SettingsContext';
import { AppText } from './AppText';
import { useTheme } from './theme';

/** Always-visible save state (SPEC §15: "وضوح حالة الحفظ"). */
export function SaveIndicator({
  status,
  labels,
}: {
  status: SaveStatus;
  labels: { saving: string; saved: string; error: string };
}) {
  const theme = useTheme();
  if (status === 'idle') return null;
  const color = status === 'error' ? theme.danger : status === 'saved' ? theme.success : theme.textMuted;
  return (
    <AppText variant="muted" style={{ color }}>
      {labels[status]}
    </AppText>
  );
}
