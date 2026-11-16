import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';
// Per-weight entry points: only these four font files are bundled, not the whole family.
import { Cairo_400Regular } from '@expo-google-fonts/cairo/400Regular';
import { Cairo_600SemiBold } from '@expo-google-fonts/cairo/600SemiBold';
import { Cairo_700Bold } from '@expo-google-fonts/cairo/700Bold';
import { Cairo_800ExtraBold } from '@expo-google-fonts/cairo/800ExtraBold';

/**
 * Cairo (Arabic + Latin in one family, so mixed text and Latin digits share one look).
 * Keys are the font-family names used in styles.
 */
export const FONT_SOURCES = {
  Cairo_400Regular,
  Cairo_600SemiBold,
  Cairo_700Bold,
  Cairo_800ExtraBold,
};

type Family = keyof typeof FONT_SOURCES;

/** Set once by the root layout after loading; while false, text falls back to the system font. */
let customFonts = false;
export function setCustomFontsEnabled(enabled: boolean) {
  customFonts = enabled;
}

/** Cairo file for a CSS-style weight (Android can't synthesize weights for a custom font). */
export function familyFor(weight: TextStyle['fontWeight']): Family {
  const w = weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight);
  if (w >= 800) return 'Cairo_800ExtraBold';
  if (w >= 700) return 'Cairo_700Bold';
  if (w >= 600) return 'Cairo_600SemiBold';
  return 'Cairo_400Regular';
}

/**
 * Adds the Cairo family matching the style's fontWeight. The weight itself is then reset,
 * because each weight is its own font file (a weight on top would make Android fall back or
 * fake-bold). An explicit fontFamily in the style wins. No-op until the fonts are loaded.
 */
export function withFont<S extends StyleProp<TextStyle>>(style: S): StyleProp<TextStyle> {
  if (!customFonts) return style;
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  if (flat.fontFamily) return style;
  return [style, { fontFamily: familyFor(flat.fontWeight), fontWeight: 'normal' }];
}

/** Font family for places that take a family string (SVG text, navigator label styles). */
export function fontFamily(weight: TextStyle['fontWeight'] = '400'): string | undefined {
  return customFonts ? familyFor(weight) : undefined;
}
