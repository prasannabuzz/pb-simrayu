import { activation, toPlan } from '@simrayu/shop';
import { router, useLocalSearchParams } from 'expo-router';
import { LifeBuoy, PlaneLanding, ReceiptText } from 'lucide-react-native';
import { View } from 'react-native';
import { Badge, Card, Empty, Failed, Menu, Notice, Rows, Section, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { PlaceMark } from '@/components/place-mark';
import { Scene } from '@/components/scene';
import { Screen, goBack } from '@/components/screen';
import { T } from '@/components/text';
import { DataBars, openInstall, openTopUp, useMark } from '@/features/esims/parts';
import { findEsim, useEsims, type EsimView } from '@/features/esims/queries';
import { canInstall, canTopUp, dataText, states, timeText } from '@/features/esims/status';
import { openOrder } from '@/features/orders/parts';
import { isTest } from '@/features/orders/queries';
import { Unlock } from '@/features/orders/unlock';
import { ago, day } from '@/lib/dates';
import { color, corner, shared, space } from '@/theme';

export default function EsimPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), q = useEsims(), e = findEsim(q.list, id);
  if (e) return <Details e={e} busy={q.isRefetching} again={q.refetch} old={q.isError} />;
  return <Screen bar="eSIM">{q.isError ? <Failed what="We couldn’t load this eSIM" retry={q.refetch} /> : q.data ? <Empty title="We can’t open that eSIM here" action={<Button onPress={goBack}>Go back</Button>}>Sign in with the account that bought it, or open it on the phone that ordered it.</Empty> : <><Shape height={260} /><Shape height={200} /></>}</Screen>;
}
function Details({ e, busy, again, old }: { e: EsimView; busy: boolean; again: () => void; old: boolean }) {
  const d = useMark(e), data = dataText(e), st = states[e.state], p = toPlan(e.package), counts = e.state === 'active' || e.state === 'used_up' || e.state === 'expired', top = canTopUp(e, e.state);
  return (
    <Screen bar={d.name} refresh={{ busy, go: again }}>
      <View style={[shared.soft, { borderRadius: corner.sheet, backgroundColor: color.white }]}><Scene place={d.code ?? d.slug} height={96} style={{ borderTopLeftRadius: corner.sheet, borderTopRightRadius: corner.sheet }} /><View style={{ padding: space.edge, gap: space.m }}>
        <View style={[shared.row, { gap: space.m }]}><PlaceMark d={d} size={32} /><T as="label" style={shared.fill}>{p.name}</T></View><View style={[shared.row, { gap: space.s, flexWrap: 'wrap' }]}><Badge tone={st.tone}>{st.label}</Badge>{isTest(e) && <Badge tone="neutral">Test</Badge>}</View>
        <View><T as="display">{counts ? data.title : data.total ? `${data.total} GB` : 'Unlimited data'}</T><T color={color.quiet}>{counts && data.total ? `of ${data.total} GB. ` : ''}{e.state === 'active' ? timeText(e) : e.state === 'expired' && e.usage?.expiresAt ? `Ended ${day(e.usage.expiresAt)}` : `for ${e.package.days} days`}</T></View>
        {counts && <DataBars e={e} height={64} />}
        {counts && e.usage && <T as="small">Updated {ago(e.usage.checkedAt)}. The supplier’s figure can be up to 20 minutes behind.</T>}
        {canInstall(e.state) && e.state !== 'said' && e.state !== 'locked' && <Button big onPress={() => openInstall(e.ref)}>Install</Button>}
        {top && <Button big kind={e.state === 'used_up' ? 'main' : 'second'} onPress={() => openTopUp(e.ref)}>Add data</Button>}
      </View></View>
      {e.state === 'locked' && <Unlock order={e.order} why="You bought this as a guest more than a day ago, so we check before showing how to install it." />}
      {old && <Notice tone="warn" title="Showing what we had last">We can’t reach SIMrayu right now.</Notice>}
      {e.state === 'unknown' && <Notice tone="warn" title="Status not available">The supplier didn’t answer. Your phone’s settings show the data used too.</Notice>}
      {e.state === 'said' && <Notice title="You told us it’s installed" action={<Button kind="second" style={{ alignSelf: 'flex-start', marginTop: space.s }} onPress={() => openInstall(e.ref)}>Install it again</Button>}>It shows as Active once the supplier sees it in use.</Notice>}
      {e.state === 'used_up' && top && <Notice tone="warn" title="Your data is used up">Add data to the same eSIM. There is nothing new to install.</Notice>}
      {(e.state === 'used_up' || e.state === 'expired') && !top && <Notice title="This eSIM can’t be topped up" action={<Button kind="second" style={{ alignSelf: 'flex-start', marginTop: space.s }} onPress={() => router.push({ pathname: '/destinations/[slug]', params: { slug: d.slug } })}>Buy a new eSIM</Button>} />}
      <Section title="About this eSIM"><Card style={{ paddingVertical: space.s }}><Rows items={[['Bought', day(e.orderedAt)], ['Days start', activation(p)], ...(e.usage?.expiresAt ? [['Ends', day(e.usage.expiresAt)] as [string, string]] : []), ['Network', p.network], ['Order', e.order]]} /></Card></Section>
      <Menu items={[...(e.state === 'active' || e.state === 'said' || e.state === 'ready' ? [{ icon: <PlaneLanding size={22} color={color.forest} />, label: 'When you land', go: () => router.push({ pathname: '/esims/[id]/install', params: { id: e.ref, at: 'land' } }) }] : []), { icon: <ReceiptText size={22} color={color.forest} />, label: 'See the order', go: () => openOrder(e.order) }, { icon: <LifeBuoy size={22} color={color.forest} />, label: 'Get help with this eSIM', go: () => router.push({ pathname: '/support/contact', params: { order: e.order } }) }]} />
      <T as="small">Don’t delete the eSIM from your phone until your trip is over. Most can be installed only once.</T>
    </Screen>
  );
}
