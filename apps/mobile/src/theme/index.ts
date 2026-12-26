import { Platform, StyleSheet, type TextStyle } from 'react-native';
import chosen from '../../../web/theme.json';
import { brand } from './brand';
import { themes } from './themes';

/** The website's colour theme. The app follows the same file, so the two always match. "Apply Theme" in the preview changes it. */
export const theme = (chosen.theme in themes ? chosen.theme : 'j') as keyof typeof themes;
/** Colours of the drawings. */
export const scene = themes[theme].scene;
/** `part` of one colour in another, for something that is pressed. */
const mix = (a: string, b: string, part: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - part) + parseInt(b.slice(i, i + 2), 16) * part).toString(16).padStart(2, '0')).join('')}`;
/** Colours by job, such as `panel`, `haze` and `goodSoft`, follow every theme. Their meanings are in packages/kit/src/theme.css. */
export const colorsOf = (id: keyof typeof themes) => {
  const c = themes[id].color, green = c.forest === brand.forest && c.pine === brand.pine;
  return {
    ...brand, ...c,
    text: c.ink, quiet: c.muted, line: c.mint, mintDown: mix(c.mint, c.pine, 0.1), buyDown: mix(c.buy, c.pine, 0.12),
    choice: c.forest === brand.forest ? c.emerald : c.forest, // an answer that can be changed. Green stays for "done" in themes that aren't green.
    edge: green ? '#8bab9b' : `${c.pine}73`, // border of a box to type in
    // Soft backgrounds for messages. Proposed, like the danger, warning and information colours in the token file.
    dangerSoft: '#fdecea', warningSoft: '#fdf3dc', infoSoft: '#e8f0fd', shade: `${c.pine}73`,
  };
};
export const color = colorsOf(theme);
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
  soft: { shadowColor: color.pine, shadowOpacity: 0.09, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  fill: { flex: 1 },
  figures: { fontVariant: ['tabular-nums'] },
});
