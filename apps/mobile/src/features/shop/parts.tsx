import { planTitle, type Place, type Plan } from '@simrayu/shop';
import { router } from 'expo-router';
import { Check, ChevronRight, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Flag, PlaceMark } from '@/components/place-mark';
import { Scene } from '@/components/scene';
import { T, useBigText } from '@/components/text';
import { useMoney } from '@/lib/prefs';
import { color, corner, shared, space } from '@/theme';

export const openPlace = (slug: string) => router.push({ pathname: '/destinations/[slug]', params: { slug } });
export const openPlan = (id: string) => router.push({ pathname: '/plans/[id]', params: { id } });
const press = ({ pressed }: { pressed: boolean }) => pressed && { opacity: 0.75 };

export function PlaceRow({ d }: { d: Place }) {
  const money = useMoney(), big = useBigText(), from = d.from && money(d.from), price = from && <View style={big ? { flexDirection: 'row', gap: 6, flexWrap: 'wrap' } : { alignItems: 'flex-end' }}><T as="small">from</T><T as="label" style={shared.figures}>{from}</T></View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${d.name}${d.covers ? `, ${d.covers.length} countries` : ''}${from ? `, from ${from}` : ''}`} onPress={() => openPlace(d.slug)} style={(x) => [shared.row, shared.soft, s.row, press(x)]}><PlaceMark d={d} /><View style={shared.fill}><T as="label" style={{ fontSize: 17 }}>{d.name}</T>{d.covers && <T as="small">{d.covers.length} countries</T>}{big && price}</View>{!big && price}<ChevronRight size={20} color={color.quiet} /></Pressable>;
}
/** A small picture card for the lists that move sideways. */
export function PlaceCard({ d, wide }: { d: Place; wide?: boolean }) {
  const money = useMoney(), from = d.from && `from ${money(d.from)}`;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${d.name}${from ? `, ${from}` : ''}`} onPress={() => openPlace(d.slug)} style={(x) => [shared.soft, s.card, { width: wide ? 268 : 164 }, press(x)]}>
    <View style={s.clip}><Scene place={d.code ?? d.slug} height={wide ? 104 : 88} /></View>
    <View style={{ padding: 14, gap: 6 }}><View style={[shared.row, { gap: 8 }]}>{d.code && <Flag code={d.code} size={24} />}<T as="heading" numberOfLines={1} style={{ fontSize: 17, lineHeight: 22, flexShrink: 1 }}>{d.name}</T></View>
      {wide && <View style={[shared.row, { gap: 5 }]}>{d.covers?.slice(0, 5).map((c) => <Flag key={c.code} code={c.code} size={22} />)}{(d.covers?.length ?? 0) > 5 && <T as="small">+{d.covers!.length - 5}</T>}</View>}
      {from && <T as="small" style={shared.figures}>{from}</T>}</View></Pressable>;
}
/** A plan in a list. The bar beside it rises with the amount of data. */
export function PlanCard({ p, rank, of, pick, compared, onCompare }: { p: Plan; rank: number; of: number; pick?: boolean; compared?: boolean; onCompare?: () => void }) {
  const money = useMoney(), big = useBigText(), price = <T as="heading" style={shared.figures}>{money(p.price)}</T>, title = `${planTitle(p)}${p.voiceMin ? ' + calls' : ''}`;
  return (
    <View style={[shared.soft, s.plan, pick && { borderColor: color.forest }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${p.days} days, ${money(p.price)}${pick ? ', our pick for this trip' : ''}`} onPress={() => openPlan(p.id)} style={(x) => [shared.row, { gap: space.l }, press(x)]}>
        <View style={s.stand}><View style={{ width: 16, borderRadius: 4, height: 16 + (36 * rank) / Math.max(1, of - 1), backgroundColor: pick ? color.forest : color.lime }} /></View>
        <View style={shared.fill}>{pick && <T as="small" color={color.forest} style={{ fontFamily: 'Inter_600SemiBold' }}>Our pick for this trip</T>}<T as="title" style={{ fontSize: 24 }}>{title}</T><T color={color.quiet}>for {p.days} days</T>{big && price}</View>
        {!big && price}
      </Pressable>
      {onCompare && <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!compared }} accessibilityLabel={`Compare ${title}, ${p.days} days`} onPress={onCompare} style={(x) => [shared.row, s.compare, press(x)]}><View style={[s.tick, compared && { backgroundColor: color.forest, borderColor: color.forest }]}>{compared ? <Check size={15} strokeWidth={3} color={color.white} /> : <Plus size={15} color={color.forest} />}</View><T as="small" color={color.forest} style={{ fontFamily: 'Inter_600SemiBold' }}>Compare</T></Pressable>}
    </View>
  );
}
const s = StyleSheet.create({
  row: { backgroundColor: color.white, borderRadius: 16, minHeight: 72, paddingHorizontal: space.l, paddingVertical: space.m, gap: space.m },
  card: { backgroundColor: color.white, borderRadius: corner.card },
  clip: { borderTopLeftRadius: corner.card, borderTopRightRadius: corner.card, overflow: 'hidden' },
  plan: { backgroundColor: color.white, borderRadius: corner.card, padding: space.l, borderWidth: 2, borderColor: color.white },
  stand: { height: 52, justifyContent: 'flex-end' },
  compare: { alignSelf: 'flex-start', minHeight: 44, gap: space.s, marginBottom: -space.s, marginTop: space.xs },
  tick: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: color.forest, alignItems: 'center', justifyContent: 'center' },
});
