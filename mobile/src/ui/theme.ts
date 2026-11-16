import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useColorScheme, type TextStyle } from 'react-native';

/**
 * Gymbro design tokens — one place for colours, type scale, spacing and radii.
 * Bold red/black identity built for mid-workout use: big numbers, wide buttons, strong contrast.
 */

export type Theme = {
  dark: boolean;
  /** Screen background. */
  bg: string;
  /** Cards, tab bar, headers. */
  surface: string;
  /** Inputs, secondary buttons, nested blocks on a card. */
  surfaceRaised: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  primaryPressed: string;
  /** Red for TEXT (lighter in dark mode so it stays readable); fills keep `primary`. */
  primaryText: string;
  /** Soft red tint for selected states and badges. */
  primaryMuted: string;
  onPrimary: string;
  danger: string;
  success: string;
  /** Text/icons drawn on a `success` fill (dark on the bright dark-mode green). */
  onSuccess: string;
  warning: string;
};

const dark: Theme = {
  dark: true,
  bg: '#0B0B0D',
  surface: '#151518',
  surfaceRaised: '#1C1C21',
  text: '#F5F5F7',
  textMuted: '#9A9AA3',
  border: '#2A2A30',
  primary: '#E01E26',
  primaryPressed: '#B5151C',
  primaryText: '#FF5A5F',
  primaryMuted: 'rgba(224,30,38,0.16)',
  onPrimary: '#FFFFFF',
  danger: '#FF4D4F',
  success: '#2BC46B',
  onSuccess: '#06130B',
  warning: '#F5A524',
};

const light: Theme = {
  dark: false,
  bg: '#F6F6F7',
  surface: '#FFFFFF',
  surfaceRaised: '#EFEFF2',
  text: '#111114',
  textMuted: '#5E5E68',
  border: '#DCDCE1',
  primary: '#D0161E',
  primaryPressed: '#A81218',
  primaryText: '#C0141B',
  primaryMuted: 'rgba(208,22,30,0.10)',
  onPrimary: '#FFFFFF',
  danger: '#C62828',
  success: '#1E8E4E',
  onSuccess: '#FFFFFF',
  warning: '#B86E00',
};

/** Lets a subtree (onboarding, daily welcome, tour card) always use the black palette. */
const ThemeOverride = createContext<Theme | null>(null);

export function ForceDarkTheme({ children }: { children: ReactNode }) {
  return createElement(ThemeOverride.Provider, { value: dark }, children);
}

/** The black palette, for places that must stay dark regardless of the light/dark setting. */
export const darkTheme = dark;

export function useTheme(): Theme {
  const override = useContext(ThemeOverride);
  const scheme = useColorScheme();
  return override ?? (scheme === 'dark' ? dark : light);
}

/**
 * Type scale. `display` is for big in-workout numbers (timer, weight × reps, calories).
 * Line heights are ~1.4–1.5× — Cairo's Arabic glyphs are tall and get clipped by tighter lines.
 * Weights map to Cairo files (400 Regular, 600 SemiBold, 700 Bold, 800 ExtraBold; see fonts.ts).
 */
export const type = {
  display: { fontSize: 40, lineHeight: 54, fontWeight: '800', fontVariant: ['tabular-nums'] },
  titleLg: { fontSize: 28, lineHeight: 40, fontWeight: '800' },
  title: { fontSize: 22, lineHeight: 32, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 28, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  small: { fontSize: 13, lineHeight: 20, fontWeight: '600' },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

/** Spacing scale (dp). */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

/** Corner radii (dp). */
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

/** Minimum touch target (dp) for in-gym, one-handed use. */
export const TOUCH = 48;

/** Control heights (dp). */
export const size = { touch: TOUCH, button: 56, buttonLg: 60, input: 52, chip: 40 } as const;
