import { Platform, StyleSheet, type TextStyle } from 'react-native';
import { brand } from './brand';

export const color = {
  ...brand,
  text: brand.ink, quiet: '#48635a', line: brand.mint,
  // Soft backgrounds for messages. Proposed, like the danger, warning and information colours in the token file.
  dangerSoft: '#fdecea', warningSoft: '#fdf3dc', infoSoft: '#e8f0fd', shade: 'rgba(0, 53, 34, 0.45)',
} as const;
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, huge: 48, edge: 20 } as const;
export const corner = { input: 14, card: 20, sheet: 28, round: 999 } as const;
/** The smallest thing a finger should have to hit. */
export const TOUCH = 48;
export const font = { display: 'Outfit_800ExtraBold', heading: 'Outfit_700Bold', body: 'Inter_400Regular', strong: 'Inter_600SemiBold' } as const;

/** Android cuts off letters such as g when the line is shorter than the font needs: 1.26 times its size for Outfit. */
const tight = (ios: number, size: number) => (Platform.OS === 'android' ? Math.ceil(size * 1.26) : ios);
export const type = {
  display: { fontFamily: font.display, fontSize: 34, lineHeight: tight(38, 34), letterSpacing: -0.8, color: color.pine },
  title: { fontFamily: font.display, fontSize: 26, lineHeight: tight(30, 26), letterSpacing: -0.4, color: color.pine },
  heading: { fontFamily: font.heading, fontSize: 20, lineHeight: tight(25, 20), color: color.pine },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: color.text },
  label: { fontFamily: font.strong, fontSize: 16, lineHeight: 22, color: color.pine },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.quiet },
} satisfies Record<string, TextStyle>;

export const shared = StyleSheet.create({
  soft: { shadowColor: brand.pine, shadowOpacity: 0.09, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  fill: { flex: 1 },
  figures: { fontVariant: ['tabular-nums'] },
});
