import { planFacts, planTitle } from '@simrayu/shop';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Card, Empty, Failed, Link, Notice, Rows, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { PlaceMark } from '@/components/place-mark';
import { Scene } from '@/components/scene';
import { Screen } from '@/components/screen';
import { T, useBigText } from '@/components/text';
import { answerFor } from '@/features/device/check';
import { useThisPhone } from '@/features/device/parts';
import { usePlace, usePlan } from '@/features/shop/queries';
import { track } from '@/lib/analytics';
import { ApiError } from '@/lib/api';
import { useMoney, usePrefs } from '@/lib/prefs';
import { color, corner, shared, space } from '@/theme';

export default function PlanPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), q = usePlan(id), p = q.data, place = usePlace(p?.place.slug), money = useMoney(), big = useBigText(), currency = usePrefs((x) => x.currency), phone = useThisPhone(), works = phone && answerFor(phone, '');
  useEffect(() => { if (p) track({ name: 'plan_viewed', place: p.place.slug, days: p.days }); }, [p]);
  if (q.isError && !p) return <Screen bar="Plan">{q.error instanceof ApiError && q.error.status === 404 ? <Empty title="This plan isn’t on sale now" action={<Button onPress={() => router.replace('/explore')}>See other plans</Button>} /> : <Failed what="We couldn’t load this plan" retry={() => void q.refetch()} />}</Screen>;
  if (!p) return <Screen bar="Plan"><Shape height={260} /><Shape height={280} /></Screen>;
  const d = place ?? { ...p.place, covers: undefined };
  return (
    <Screen bar={p.place.name} foot={<View style={big ? { gap: space.s } : [shared.row, { gap: space.l }]}><View><T as="small">{planTitle(p)}, {p.days} days</T><T as="title" style={shared.figures}>{money(p.price)}</T></View><Button big style={big ? undefined : shared.fill} onPress={() => router.push({ pathname: '/checkout/[id]', params: { id: p.id } })}>Buy this eSIM</Button></View>}>
      <View style={{ borderRadius: corner.sheet, overflow: 'hidden', backgroundColor: color.pine }}><Scene place={d.code ?? p.place.slug} height={110} /><View style={{ padding: space.xl, gap: space.s }}><View style={[shared.row, { gap: space.m }]}><PlaceMark d={d} size={32} /><T as="label" color={color.mint} style={shared.fill}>{p.place.name}</T></View><T as="display" color={color.white} style={{ fontSize: 44, lineHeight: 48 }}>{planTitle(p)}{p.voiceMin ? ' + calls' : ''}</T><T color={color.mint} style={{ fontSize: 18 }}>for {p.days} days</T></View></View>
      <Card style={{ paddingVertical: space.s }}><Rows items={[['Lasts', `${p.days} days`], ...planFacts(p).filter(([k]) => k !== 'Fair use'), ...(d.covers ? [['Works in', `${d.covers.length} countries`] as [string, string]] : [])]} /></Card>
      {p.fairUse && <Notice tone="warn" title="Fair use">{p.fairUse}</Notice>}
      {works === 'yes' ? <Notice tone="good" title={`Your ${phone!.model} supports eSIM`} action={<Link onPress={() => router.push('/devices')}>Check another phone</Link>}>It must not be locked to a carrier.</Notice> : works === 'no' ? <Notice tone="bad" title={`Your ${phone!.model} has no eSIM`} action={<Link onPress={() => router.push('/devices')}>Check another phone</Link>}>This plan won’t work on it. You can still buy it for a different phone.</Notice> : <Notice tone="warn" title="Check your phone first" action={<Link onPress={() => router.push('/devices')}>Check my phone</Link>}>It needs eSIM and must not be locked to a carrier.</Notice>}
      <Card style={{ gap: space.l }}><Good title="When to install">{p.activation === 'installation' ? 'This plan’s days start as soon as you install it, so wait until just before you travel.' : p.activation === 'first-use' ? 'Install it on Wi-Fi before you leave. The days start when you connect abroad.' : 'Install it on Wi-Fi just before you travel. We haven’t confirmed when this plan’s days start.'}</Good>
        <View><Good title="If something goes wrong">If we can’t deliver, you get your money back. After delivery, ask within 30 days and before using any data.</Good><Link onPress={() => router.push({ pathname: '/policies/[slug]', params: { slug: 'refunds' } })}>Refund policy</Link></View>
        <Good title="The price">{`Tax and fees are included.${currency === 'USD' ? ' You pay in NPR.' : ''}`}</Good></Card>
    </Screen>
  );
}
const Good = ({ title, children }: { title: string; children: string }) => <View style={{ gap: space.xs }}><T as="heading">{title}</T><T color={color.quiet}>{children}</T></View>;
