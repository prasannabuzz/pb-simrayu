import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { T } from '@/components/text';
import { color, font, shared, space } from '@/theme';

/** Questions that open to show their answer. */
export function Faqs({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return <View style={{ gap: space.m }}>{items.map((f) => { const on = open === f.q; return <View key={f.q} style={[shared.soft, s.box]}><Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={f.q} onPress={() => setOpen(on ? null : f.q)} style={[shared.row, s.head]}><T as="label" style={shared.fill}>{f.q}</T><ChevronDown size={20} color={color.pine} style={{ transform: [{ rotate: on ? '180deg' : '0deg' }] }} /></Pressable>{on && <T style={{ paddingBottom: space.l }} color={color.quiet}>{f.a}</T>}</View>; })}</View>;
}
export const Numbered = ({ steps }: { steps: string[] }) => <View style={{ gap: space.m }}>{steps.map((x, i) => <View key={x} accessible accessibilityLabel={`${i + 1}. ${x}`} style={{ flexDirection: 'row', gap: space.m }}><View style={s.number}><T style={{ fontFamily: font.heading, lineHeight: 22 }} maxFontSizeMultiplier={1.4} color={color.pine}>{i + 1}</T></View><T style={[shared.fill, { paddingTop: 4 }]}>{x}</T></View>)}</View>;
const s = StyleSheet.create({ box: { backgroundColor: color.white, borderRadius: 16, paddingHorizontal: space.l }, head: { minHeight: 60, gap: space.m, paddingVertical: space.m }, number: { width: 32, height: 32, borderRadius: 16, backgroundColor: color.mint, alignItems: 'center', justifyContent: 'center' } });
