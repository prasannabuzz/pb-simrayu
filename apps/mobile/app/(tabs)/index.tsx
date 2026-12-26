import { popularOf, wideOf } from '@simrayu/shop';
import { router } from 'expo-router';
import { Bell, CircleHelp, Smartphone, Tag } from 'lucide-react-native';
import { Image, ScrollView, View } from 'react-native';
import { Card, Empty, Failed, Link, Section, Shape } from '@/components/bits';
import { Button, IconButton } from '@/components/button';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { useMessages } from '@/features/account/queries';
import { EsimHero } from '@/features/esims/parts';
import { useEsims } from '@/features/esims/queries';
import { current } from '@/features/esims/status';
import { PlaceCard, PlaceRow, openPlace } from '@/features/shop/parts';
import { useOffers, usePlaces, usePlans } from '@/features/shop/queries';
import { TripSentence, useSuggestion } from '@/features/shop/trip';
import { useMoney, usePrefs } from '@/lib/prefs';
import { color, shared, space } from '@/theme';

export default function Home() {
  const places = usePlaces(), esims = useEsims(), now = current(esims.list ?? []), unread = useMessages().data?.some((m) => !m.read), offers = useOffers().data ?? [], recent = usePrefs((p) => p.recent);
  const seen = recent.map((r) => places.data?.find((p) => p.slug === r)).filter((p) => !!p).slice(0, 3), refresh = () => { void places.refetch(); void esims.refetch(); };
  return (
    <Screen tab refresh={{ busy: places.isRefetching && !places.isPending, go: refresh }}>
      <View style={[shared.row, { justifyContent: 'space-between', marginBottom: -space.s }]}><Image accessibilityLabel="SIMrayu" source={require('../../assets/logo.png')} style={{ width: 138, height: 37 }} resizeMode="contain" />
        <View style={[shared.row, { marginRight: -space.m }]}><IconButton name={unread ? 'Messages, some unread' : 'Messages'} badge={unread} onPress={() => router.push('/notifications')}><Bell size={24} color={color.pine} /></IconButton><IconButton name="Help" onPress={() => router.push('/support')}><CircleHelp size={24} color={color.pine} /></IconButton></View></View>
      {now ? <EsimHero e={now} /> : <T as="display">Your signal, wherever you land.</T>}
      {places.isError && !places.data ? <Failed what="We couldn’t load the plans" retry={refresh} /> : !places.data ? <><Shape height={280} /><Shape height={160} /></> : !places.data.length ? <Empty title="Plans aren’t available right now">The problem is on our side. Orders you have already placed are safe.</Empty> : <>
        <Suggested again={!!now} />
        <Section title="Popular from Nepal" more={{ label: 'See all', go: () => router.push('/explore') }}><Sideways>{popularOf(places.data).slice(0, 8).map((d) => <PlaceCard key={d.slug} d={d} />)}</Sideways></Section>
        <Section title="More than one stop?"><Sideways>{wideOf(places.data).map((d) => <PlaceCard key={d.slug} d={d} wide />)}</Sideways></Section>
        {offers.map((o) => <Card key={o.id} tone="mint" style={[shared.row, { gap: space.l }]}><Tag size={28} color={color.forest} /><View style={shared.fill}><T as="heading">{o.title}</T><T>{o.body}</T></View></Card>)}
        {seen.length > 0 && <Section title="You looked at"><View style={{ gap: space.m }}>{seen.map((d) => <PlaceRow key={d.slug} d={d} />)}</View></Section>}
        <Card style={{ gap: space.m }}><View style={[shared.row, { gap: space.m }]}><Smartphone size={28} color={color.forest} /><T as="heading" style={shared.fill}>Will it work on your phone?</T></View><T color={color.quiet}>Check before you pay. It takes a few seconds.</T><Button kind="second" onPress={() => router.push('/devices')}>Check my phone</Button></Card>
      </>}
    </Screen>
  );
}
const Sideways = ({ children }: { children: React.ReactNode }) => <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.edge, marginVertical: -space.s }} contentContainerStyle={{ paddingHorizontal: space.edge, paddingVertical: space.s, gap: space.m }}>{children}</ScrollView>;

/** The trip sentence with the plan it leads to. */
function Suggested({ again }: { again: boolean }) {
  const places = usePlaces().data, slug = usePrefs((p) => p.trip.slug), currency = usePrefs((p) => p.currency), plans = usePlans(slug), pick = useSuggestion(slug, plans.data), money = useMoney();
  return (
    <Card style={{ gap: space.l }}>
      {again && <T as="small">Planning another trip?</T>}
      <TripSentence places={places} />
      {plans.isError ? <Failed what="We couldn’t load these plans" retry={() => void plans.refetch()} /> : !plans.data ? <Shape height={190} /> : !pick ? <T>We can’t sell a plan for this place at the moment.</T> :
        <Card tone="pine" style={{ gap: space.s, marginHorizontal: -space.s, marginBottom: -space.s }}>
          <T as="label" color={color.lime}>Our pick for this trip</T>
          <View style={[shared.row, { justifyContent: 'space-between', gap: space.s, flexWrap: 'wrap' }]}><T as="display" color={color.white}>{pick.title}</T><T as="title" color={color.white} style={shared.figures}>{money(pick.plan.price)}</T></View>
          <T color={color.mint}>for {pick.plan.days} days in {pick.plan.place.name}</T><T color={color.white}>{pick.why}</T>
          <T as="small" color={color.mint}>Tax and fees included.{currency === 'USD' ? ' You pay in NPR.' : ''}</T>
          <Button kind="dark" big style={{ marginTop: space.s }} onPress={() => router.push({ pathname: '/plans/[id]', params: { id: pick.plan.id } })}>See this plan</Button>
        </Card>}
      {!!pick && <Link onPress={() => openPlace(slug)}>{`See all ${pick.plan.place.name} plans`}</Link>}
    </Card>
  );
}
