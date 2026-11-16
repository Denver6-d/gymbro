import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { repos, type Program } from '@/data';
import { sortPrograms } from '@/domain/program';

type ListState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; programs: Program[] };

/** All programs (current first, archived last). Reloads on focus; keeps old data while reloading. */
export function usePrograms() {
  const [state, setState] = useState<ListState>({ status: 'loading' });
  const hasData = useRef(false);

  const load = useCallback(() => {
    let cancelled = false;
    repos.programs
      .list()
      .then((ps) => {
        if (cancelled) return;
        hasData.current = true;
        setState({ status: 'ready', programs: sortPrograms(ps) });
      })
      .catch((err) => {
        console.warn('Failed to load programs', err);
        if (!cancelled && !hasData.current) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(load);
  return { state, reload: load };
}

type OneState = { status: 'loading' } | { status: 'error' } | { status: 'notFound' } | { status: 'ready'; program: Program };

/** One program by id. `run` performs a write and then re-reads it; resolves false on failure. */
export function useProgram(id: string | undefined) {
  const [state, setState] = useState<OneState>({ status: 'loading' });
  const [busy, setBusy] = useState(false);

  const fetch = useCallback(async () => {
    const p = id ? await repos.programs.get(id) : null;
    setState(p ? { status: 'ready', program: p } : { status: 'notFound' });
  }, [id]);

  const load = useCallback(() => {
    fetch().catch((err) => {
      console.warn('Failed to load program', err);
      setState((s) => (s.status === 'ready' ? s : { status: 'error' }));
    });
  }, [fetch]);

  useFocusEffect(load);

  const run = useCallback(
    async (op: () => Promise<void>) => {
      setBusy(true);
      try {
        await op();
        await fetch();
        return true;
      } catch (err) {
        console.warn('Program write failed', err);
        await fetch().catch(() => undefined);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [fetch],
  );

  return { state, reload: load, run, busy };
}
