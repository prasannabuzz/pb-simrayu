import { Image, StyleSheet, View } from 'react-native';
import type { Place } from '@simrayu/shop';
import { color, font } from '@/theme';
import { flags } from './flags';
import { T } from './text';

export const Flag = ({ code, size = 30 }: { code: string; size?: number }) => (flags[code] ? <Image accessible={false} source={flags[code]} style={[s.flag, { width: size, height: size * 0.75 }]} /> : <View style={{ width: size, height: size * 0.75 }} />);
/** The flag, or the number of countries for a wider plan. */
export const PlaceMark = ({ d, size = 40 }: { d: Pick<Place, 'code' | 'covers'>; size?: number }) => d.code ? <Flag code={d.code} size={size} /> : <View accessible={false} importantForAccessibility="no-hide-descendants" style={[s.number, { width: size, height: size * 0.75 }]}><T allowFontScaling={false} color={color.white} style={{ fontFamily: font.display, fontSize: size * 0.42, lineHeight: size * 0.55 }}>{d.covers?.length ?? '+'}</T></View>;
const s = StyleSheet.create({
  flag: { borderRadius: 5, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(15,42,30,0.25)' },
  number: { borderRadius: 6, backgroundColor: color.pine, alignItems: 'center', justifyContent: 'center' },
});
