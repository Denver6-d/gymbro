import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useSettings } from '@/state/SettingsContext';
import i18n, { deviceLanguage, directionOf, type Direction, type Language } from './index';

type LocaleValue = {
  language: Language;
  direction: Direction;
  isRTL: boolean;
  setLanguage: (lang: Language) => void;
};

const LocaleContext = createContext<LocaleValue | null>(null);

/**
 * In-app language, persisted through the settings repository (null = device language).
 * Direction is applied by the root layout via a `direction` style, which works in
 * Expo Go without a reload (I18nManager.forceRTL does not).
 */
export function AppLocaleProvider({ children }: { children: ReactNode }) {
  const { settings, update } = useSettings();
  const language = settings.language ?? deviceLanguage();

  useEffect(() => {
    if (i18n.language !== language) i18n.changeLanguage(language);
  }, [language]);

  const value = useMemo<LocaleValue>(() => {
    const direction = directionOf(language);
    return {
      language,
      direction,
      isRTL: direction === 'rtl',
      setLanguage: (lang) => {
        i18n.changeLanguage(lang);
        update('language', lang);
      },
    };
  }, [language, update]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useAppLocale(): LocaleValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useAppLocale must be used inside AppLocaleProvider');
  return ctx;
}
