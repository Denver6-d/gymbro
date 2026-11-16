import type { ComponentProps } from 'react';
import { Text as RNText, TextInput as RNTextInput } from 'react-native';
import { withFont } from './fonts';

// React 19: `ref` is an ordinary prop, so it passes through `...props` without forwardRef.

/** Drop-in `Text` that renders in the app font (Cairo) at the style's weight. */
export function Text(props: ComponentProps<typeof RNText>) {
  return <RNText {...props} style={withFont(props.style)} />;
}

/** Drop-in `TextInput` in the app font. */
export function TextInput(props: ComponentProps<typeof RNTextInput>) {
  return <RNTextInput {...props} style={withFont(props.style)} />;
}
