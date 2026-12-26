import { activation, perGb, planTitle, yesNo, type Plan } from '@simrayu/shop';
import { useQueries } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Card, Empty, Failed, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { Screen, goBack } from '@/components/screen';
import { T } from '@/components/text';
import { api } from '@/lib/api';
import { useMoney } from '@/lib/prefs';
import { color, shared, space } from '@/theme';

export default function Compare() {
  const { ids = '' } = useLocalSearchParams<{ ids: string }>(), list = ids.split(',').filter(Boolean).slice(0, 3), money = useMoney(), { width, fontScale } = useWindowDimensions();
  const qs = useQueries({ queries: list.map((id) => ({ queryKey: ['plan', id], queryFn: () => api.plan(id) })) }), plans = qs.map((q) => q.data).filter((p) => !!p);
  if (list.length < 2) return <Screen bar="Compare"><Empty title="Choose two or three plans" action={<Button onPress={goBack}>Back to the plans</Button>} /></Screen>;
  if (qs.some((q) => q.isError)) return <Screen bar="Compare"><Failed what="We couldn’t load these plans" retry={() => qs.forEach((q) => void q.refetch())} /></Screen>;
  if (plans.length < list.length) return <Screen bar="Compare"><Shape height={420} /></Screen>;
  const rows: [string, (p: Plan) => string][] = [['Price', (p) => money(p.price)], ['Lasts', (p) => `${p.days} days`], ['Per GB', (p) => { const g = perGb(p); return g ? money(g) : 'No limit'; }], ['Days start', activation], ['Calls and texts', (p) => (p.voiceMin === null ? 'Data only' : `${p.voiceMin} min, ${p.sms ?? 0} texts`)], ['Hotspot', (p) => yesNo(p.hotspot)], ['Add data later', (p) => yesNo(p.topUp)], ['5G', (p) => (p.has5g === null ? 'Not confirmed' : p.has5g ? 'Where available' : 'No')], ['Network', (p) => p.network], ['Fair use', (p) => p.fairUse ?? 'No limit given']];
  // Side by side while the text still fits. With large text, the columns get wider and move sideways.
  const column = Math.max((Math.min(width, 640) - space.edge * 2 - space.l * 2) / plans.length, 96 * fontScale);
  return (
    <Screen bar="Compare" title={`${plans[0]!.place.name} plans`}>
      <Card style={{ paddingHorizontal: space.l }}><ScrollView horizontal showsHorizontalScrollIndicator={false}><View>
        <View style={shared.row}>{plans.map((p) => <View key={p.id} style={[s.cell, { width: column }]}><T as="title" style={{ fontSize: 21 }}>{planTitle(p)}</T></View>)}</View>
        {rows.map(([k, f]) => <View key={k} style={s.row}><T as="small" accessible={false}>{k}</T><View style={[shared.row, { alignItems: 'flex-start' }]}>{plans.map((p) => <T key={p.id} accessibilityLabel={`${planTitle(p)}, ${k}: ${f(p)}`} as="label" style={[s.cell, { width: column, fontSize: 15 }]}>{f(p)}</T>)}</View></View>)}
        <View style={[shared.row, { paddingTop: space.m }]}>{plans.map((p) => <View key={p.id} style={[s.cell, { width: column }]}><Button kind="second" accessibilityLabel={`Choose ${planTitle(p)}, ${p.days} days`} style={{ paddingHorizontal: space.s }} onPress={() => router.push({ pathname: '/plans/[id]', params: { id: p.id } })}>Choose</Button></View>)}</View>
      </View></ScrollView></Card>
    </Screen>
  );
}
const s = StyleSheet.create({ row: { borderTopWidth: 1, borderTopColor: color.line, paddingVertical: space.m, gap: 2 }, cell: { paddingRight: space.s } });
