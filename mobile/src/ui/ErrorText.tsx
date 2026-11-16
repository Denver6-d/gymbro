import type { ReactNode } from 'react';
import { IconLabel } from './IconLabel';
import { useTheme } from './theme';

/**
 * Error / warning message. The alert icon tells it apart from brand-red text, since the
 * error colour and the brand red are both reds.
 */
export function ErrorText({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <IconLabel icon="alert" iconColor={theme.danger} color={theme.danger} iconSize={18}>
      {children}
    </IconLabel>
  );
}
