import { useLocalSearchParams, router } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Card, Choices, Empty, Failed, Section, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { Tick } from '@/components/field';
import { Flag, PlaceMark } from '@/components/place-mark';
import { Scene } from '@/components/scene';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { T } from '@/components/text';
import { activeFilters, filterPlans, noFilters, type Filters } from '@/features/shop/filter';
import { PlaceRow, PlanCard } from '@/features/shop/parts';
import { usePlaces, usePlans } from '@/features/shop/queries';
import { TripSentence, useSuggestion } from '@/features/shop/trip';
import { usePrefs } from '@/lib/prefs';
import { color, corner, shared, space } from '@/theme';

const MOST = 3;
export default function PlacePage() {
  const { slug } = useLocalSearchParams<{ slug: string }>(), places = usePlaces(), d = places.data?.find((p) => p.slug === slug), plans = usePlans(slug), pick = useSuggestion(slug, plans.data);
  const [f, setF] = useState<Filters>(noFilters), [open, setOpen] = useState(false), [chosen, setChosen] = useState<string[]>([]), visited = usePrefs((p) => p.visited), known = !!d;
  useEffect(() => { if (known) visited(slug); }, [known, slug, visited]);
  const shown = filterPlans(plans.data ?? [], f), bySize = [...(plans.data ?? [])].sort((a, b) => (a.dataGb ?? Infinity) - (b.dataGb ?? Infinity)), n = activeFilters(f), wider = (places.data ?? []).filter((r) => r.covers?.some((c) => c.slug === slug));
  const list = n || f.sort !== 'price' ? shown : [...shown].sort((a, b) => Number(b.id === pick?.plan.id) - Number(a.id === pick?.plan.id));
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(-MOST)));
  if (places.data && !d) return <Screen bar="Not found"><Empty title="We don’t have that place" action={<Button onPress={() => router.replace('/explore')}>See every place</Button>} /></Screen>;
  return (
    <Screen bar={d?.name} foot={chosen.length > 1 && <Button big onPress={() => router.push({ pathname: '/compare', params: { ids: chosen.join(',') } })}>{`Compare ${chosen.length} plans`}</Button>}>
      {d ? <View style={[shared.soft, { borderRadius: corner.sheet, backgroundColor: color.white }]}><Scene place={d.code ?? d.slug} height={120} style={{ borderTopLeftRadius: corner.sheet, borderTopRightRadius: corner.sheet }} /><View style={{ padding: space.edge, gap: space.s }}><View style={[shared.row, { gap: space.m }]}><PlaceMark d={d} size={48} /><T as="display" style={shared.fill}>{d.name}</T></View><T>{d.note}</T></View></View> : <Shape height={220} />}
      <Card tone="panel"><TripSentence staying /></Card>
      {plans.isError && !plans.data ? <Failed what="We couldn’t load these plans" retry={() => void plans.refetch()} /> : !plans.data ? <Shape height={104} count={4} /> : !plans.data.length ? <Empty title="No plans right now">We can’t sell this one at the moment. Please try again later.</Empty> :
        <Section title="Plans">
          <View style={[shared.row, { justifyContent: 'space-between', gap: space.s }]}><T as="small" accessibilityLiveRegion="polite" style={shared.fill}>{list.length} of {plans.data.length}. Tax and fees included.</T><Button kind="second" icon={<SlidersHorizontal size={18} color={color.pine} />} onPress={() => setOpen(true)}>{n ? `Filters (${n})` : 'Filter'}</Button></View>
          {list.map((p) => <PlanCard key={p.id} p={p} rank={bySize.indexOf(p)} of={bySize.length} pick={p.id === pick?.plan.id} compared={chosen.includes(p.id)} onCompare={() => toggle(p.id)} />)}
          {!list.length && <Empty title="No plan fits all of that" action={<Button kind="second" onPress={() => setF(noFilters)}>Clear filters</Button>} />}
          <T as="small">Tick two or three plans to see them side by side.</T>
        </Section>}
      {d?.covers && <Section title={`Works in ${d.covers.length} countries`}><Card style={[shared.wrap, { rowGap: space.m }]}>{d.covers.map((c) => <View key={c.slug} style={[shared.row, { width: '50%', gap: space.s, paddingRight: space.s }]}><Flag code={c.code} size={26} /><T style={shared.fill}>{c.name}</T></View>)}</Card></Section>}
      {wider.length > 0 && d && <Section title={`Going further than ${d.name}?`}><T color={color.quiet}>These eSIMs work here and in other countries.</T>{wider.map((r) => <PlaceRow key={r.slug} d={r} />)}</Section>}
      <Sheet open={open} title="Filter plans" onClose={() => setOpen(false)}>
        <T as="label">Data</T><Choices label="Data" value={f.data} onChange={(data) => setF({ ...f, data })} options={[{ value: 'any', label: 'Any' }, { value: 'small', label: 'Up to 3 GB' }, { value: 'medium', label: '4 to 10 GB' }, { value: 'large', label: 'More than 10 GB' }, { value: 'unlimited', label: 'Unlimited' }]} />
        <T as="label">Lasts at least</T><Choices label="Days" value={f.days} onChange={(days) => setF({ ...f, days })} options={[{ value: 'any', label: 'Any' }, { value: '7', label: '7 days' }, { value: '15', label: '15 days' }, { value: '30', label: '30 days' }]} />
        <View>{plans.data?.some((p) => p.voiceMin !== null) && <Tick label="Calls and texts" checked={f.calls} onChange={(calls) => setF({ ...f, calls })} />}<Tick label="Can add data later" checked={f.topUp} onChange={(topUp) => setF({ ...f, topUp })} />{plans.data?.some((p) => p.has5g) && <Tick label="5G confirmed" checked={f.fiveG} onChange={(fiveG) => setF({ ...f, fiveG })} />}<Tick label="Hotspot confirmed" checked={f.hotspot} onChange={(hotspot) => setF({ ...f, hotspot })} /></View>
        <T as="label">Order</T><Choices label="Order" value={f.sort} onChange={(sort) => setF({ ...f, sort })} options={[{ value: 'price', label: 'Lowest price' }, { value: 'data', label: 'Most data' }, { value: 'days', label: 'Longest' }]} />
        <Button big onPress={() => setOpen(false)}>{`Show ${shown.length} ${shown.length === 1 ? 'plan' : 'plans'}`}</Button><Button kind="quiet" onPress={() => setF(noFilters)}>Clear filters</Button>
      </Sheet>
    </Screen>
  );
}
