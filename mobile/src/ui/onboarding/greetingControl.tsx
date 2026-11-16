import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react';

/**
 * Lets screens ask the onboarding layer to show the daily welcome screen right away.
 * Used by the development-only buttons in Settings (the gate is a sibling of the screens,
 * so it registers its handler here).
 */
type GreetingControl = {
  /** Show the daily screen now, ignoring the last-greeting date. False if it can't (e.g. tour on screen). */
  showNow: () => boolean;
  /** Called by the gate to plug in its handler. */
  setHandler: (fn: (() => boolean) | null) => void;
};

const Ctx = createContext<GreetingControl | null>(null);

export function GreetingControlProvider({ children }: { children: ReactNode }) {
  const handler = useRef<(() => boolean) | null>(null);
  const value = useMemo<GreetingControl>(
    () => ({
      showNow: () => handler.current?.() ?? false,
      setHandler: (fn) => {
        handler.current = fn;
      },
    }),
    [],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGreetingControl(): GreetingControl {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useGreetingControl must be used inside GreetingControlProvider');
  return ctx;
}
