import { Text, useWindowDimensions, type TextProps } from 'react-native';
import { type } from '@/theme';

interface Props extends TextProps { as?: keyof typeof type; color?: string; center?: boolean }
/** All text goes through here, so sizes and fonts stay the same. It grows with the phone's own text setting.
 *  Headings are large already, so they stop at one and a half times. Words then don't break in the middle. */
export function T({ as = 'body', color, center, style, ...p }: Props) {
  const heading = as === 'display' || as === 'title' || as === 'heading';
  return <Text accessibilityRole={heading ? 'header' : undefined} maxFontSizeMultiplier={heading ? 1.5 : undefined} {...p} style={[type[as], color ? { color } : null, center && { textAlign: 'center' }, style]} />;
}
/** True when the phone's text is set very large. Things that sit side by side then go under each other. */
export const useBigText = () => useWindowDimensions().fontScale > 1.4;
