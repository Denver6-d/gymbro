import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';
import { repos, DEFAULT_SETTINGS, type Settings } from '@/data';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

type SettingsValue = {
  settings: Settings;
  saveStatus: SaveStatus;
  /**
   * Re-read settings from storage. While loading, the whole app below the provider is
   * replaced by the loading view, so every screen and context starts fresh afterwards
   * (used after "delete all data").
   */
  reload: () => void;
  /**
   * Optimistic; resolves false (and rolls back) if it could not be saved. Pass an updater
   * `(current) => next` to build on the latest value — e.g. two quick changes to the same
   * object (profile, notifications) never overwrite each other with a stale copy.
   */
  update: <K extends keyof Settings>(key: K, value: Settings[K] | ((current: Settings[K]) => Settings[K])) => Promise<boolean>;
};

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; settings: Settings };

const SettingsContext = createContext<SettingsValue | null>(null);

/**
 * Loads settings once at startup and exposes them app-wide.
 * `renderLoading` / `renderError` let the root layout show proper states.
 */
export function SettingsProvider({
  children,
  renderLoading,
  renderError,
}: {
  children: ReactNode;
  renderLoading: () => ReactNode;
  renderError: (retry: () => void) => ReactNode;
}) {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const settingsRef = useRef<Settings>(DEFAULT_SETTINGS);

  const loadSettings = useCallback(() => {
    setLoad({ status: 'loading' });
    repos.settings
      .getAll()
      .then((settings) => {
        settingsRef.current = settings;
        setLoad({ status: 'ready', settings });
      })
      .catch((err) => {
        console.warn('Failed to load settings', err);
        setLoad({ status: 'error' });
      });
  }, []);

  useEffect(loadSettings, [loadSettings]);

  // Light/dark choice: overriding the app's colour scheme makes useColorScheme() (and so
  // useTheme and native dialogs) follow it everywhere; 'auto' goes back to the phone setting.
  const themePref = load.status === 'ready' ? load.settings.theme : 'system';
  useEffect(() => {
    Appearance.setColorScheme(themePref === 'system' ? 'auto' : themePref);
  }, [themePref]);

  const update = useCallback(
    async <K extends keyof Settings>(key: K, input: Settings[K] | ((current: Settings[K]) => Settings[K])) => {
      const before = settingsRef.current[key];
      // Settings values are never functions, so a function here is always an updater.
      const value = typeof input === 'function' ? (input as (c: Settings[K]) => Settings[K])(before) : input;
      settingsRef.current = { ...settingsRef.current, [key]: value };
      setLoad({ status: 'ready', settings: settingsRef.current }); // optimistic: UI reacts instantly
      setSaveStatus('saving');
      try {
        await repos.settings.set(key, value);
        setSaveStatus('saved');
        return true;
      } catch (err) {
        console.warn('Failed to save setting', key, err);
        // Roll back only this key, and only if nothing changed it since (other keys and
        // later successful saves stay as they are).
        if (settingsRef.current[key] === value) {
          settingsRef.current = { ...settingsRef.current, [key]: before };
          setLoad({ status: 'ready', settings: settingsRef.current });
        }
        setSaveStatus('error');
        return false;
      }
    },
    [],
  );

  const value = useMemo<SettingsValue | null>(
    () => (load.status === 'ready' ? { settings: load.settings, saveStatus, update, reload: loadSettings } : null),
    [load, saveStatus, update, loadSettings],
  );

  if (load.status === 'loading') return <>{renderLoading()}</>;
  if (load.status === 'error' || !value) return <>{renderError(loadSettings)}</>;
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
