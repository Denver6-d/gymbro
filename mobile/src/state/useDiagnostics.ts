import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { repos, type DiagnosticsInfo } from '@/data';

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; info: DiagnosticsInfo };

/** Reloads DB diagnostics every time the screen gains focus. */
export function useDiagnostics() {
  const [state, setState] = useState<State>({ status: 'loading' });

  const reload = useCallback(() => {
    let cancelled = false;
    repos.diagnostics
      .info()
      .then((info) => !cancelled && setState({ status: 'ready', info }))
      .catch((err) => {
        console.warn('Diagnostics failed', err);
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(reload);
  return state;
}
