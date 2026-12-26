import { formatMoney, stageLabel, type OrderLine } from '@simrayu/shop';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge } from '@/components/bits';
import { PlaceMark } from '@/components/place-mark';
import { T } from '@/components/text';
import { usePlace } from '@/features/shop/queries';
import { day } from '@/lib/dates';
import { color, corner, shared, space } from '@/theme';
import { deliveryText, isTest, paymentText } from './queries';

export const openOrder = (number: string) => router.push({ pathname: '/orders/[number]', params: { number } });
export function OrderRow({ o }: { o: OrderLine }) {
  const st = stageLabel[o.stage], place = usePlace(o.package.destination.slug), d = place ?? { code: o.package.destination.iso2 ?? undefined }, amount = formatMoney(o.totalMinor, o.currency), title = o.kind === 'topup' ? `${o.package.title}, added` : o.package.title;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${isTest(o) ? 'Test order. ' : ''}${title}, ${amount}. ${st.label}. Payment: ${paymentText(o)}. Delivery: ${deliveryText(o)}. Order ${o.number}, ${day(o.createdAt)}`} onPress={() => openOrder(o.number)} style={({ pressed }) => [shared.soft, s.row, pressed && { opacity: 0.75 }]}>
    <View style={[shared.row, { gap: space.m }]}><PlaceMark d={d} size={36} /><View style={shared.fill}><T as="label" style={{ fontSize: 17 }}>{title}</T><T as="small">{o.number}, {day(o.createdAt)}</T></View><ChevronRight size={20} color={color.quiet} /></View>
    <View style={[shared.row, { justifyContent: 'space-between', gap: space.s, flexWrap: 'wrap' }]}><View style={[shared.row, { gap: space.s, flexWrap: 'wrap' }]}><Badge tone={st.tone}>{st.label}</Badge>{isTest(o) && <Badge tone="neutral">Test</Badge>}</View><T as="label" style={shared.figures}>{amount}</T></View>
    <View style={s.two}><T as="small" style={shared.fill}>Payment: {paymentText(o)}</T><T as="small" style={shared.fill}>Delivery: {deliveryText(o)}</T></View>
  </Pressable>;
}
/** One stop on the line from payment to landing. */
export function Stop({ state, title, children, last }: { state: 'done' | 'now' | 'later' | 'bad'; title: string; children?: ReactNode; last?: boolean }) {
  const dot = { done: color.emerald, now: color.lime, later: color.mint, bad: color.danger }[state];
  return (
    <View style={{ flexDirection: 'row', gap: space.l }}>
      <View style={{ alignItems: 'center', width: 22 }}><View style={[s.dot, { backgroundColor: dot }, state === 'now' && { borderWidth: 3, borderColor: color.pine }]} />{!last && <View style={[s.line, { backgroundColor: state === 'done' ? color.emerald : color.mint }]} />}</View>
      <View style={[shared.fill, { paddingBottom: last ? 0 : space.xl, gap: space.s }]}><T as="heading" accessibilityLabel={`${title}${{ done: ', done', now: ', now', later: ', later', bad: ', problem' }[state]}`} color={state === 'later' ? color.quiet : undefined}>{title}</T>{children}</View>
    </View>
  );
}
const s = StyleSheet.create({
  row: { backgroundColor: color.white, borderRadius: corner.card, padding: space.l, gap: space.m }, two: { flexDirection: 'row', gap: space.m, borderTopWidth: 1, borderTopColor: color.line, paddingTop: space.m },
  dot: { width: 20, height: 20, borderRadius: 6, marginTop: 3 }, line: { width: 4, flex: 1, marginTop: 4, marginBottom: 1, borderRadius: 2 },
});
