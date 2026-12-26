import { activation, formatMoney, methodName, orderTitle, toPlan } from '@simrayu/shop';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { Badge, Card, Failed, Menu, Notice, Rows, Section, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { PlaceMark } from '@/components/place-mark';
import { Scene } from '@/components/scene';
import { Screen, goBack } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { T } from '@/components/text';
import { FindOrder, SignInFirst } from '@/features/account/parts';
import { useEsims } from '@/features/esims/queries';
import { Stop } from '@/features/orders/parts';
import { isTest, paidStage, paying, useOrder } from '@/features/orders/queries';
import { Unlock } from '@/features/orders/unlock';
import { usePlace } from '@/features/shop/queries';
import { track } from '@/lib/analytics';
import { ApiError, api, messageOf } from '@/lib/api';
import { day } from '@/lib/dates';
import { done as feelDone } from '@/lib/phone';
import { color, corner, shared, space } from '@/theme';
import { LifeBuoy, ReceiptText, Undo2 } from 'lucide-react-native';

export default function OrderPage() {
  const { number, fresh } = useLocalSearchParams<{ number: string; fresh?: string }>(), q = useOrder(number), o = q.data, cache = useQueryClient(), place = usePlace(o?.package.destination.slug), esims = useEsims();
  const [asking, setAsking] = useState(false), [why, setWhy] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), title = o && orderTitle(o), stage = o?.stage, kind = o?.kind;
  useEffect(() => { if (title) AccessibilityInfo.announceForAccessibility(title); }, [title]);
  useEffect(() => { if (stage !== 'ready' || !fresh) return; feelDone(); track({ name: kind === 'topup' ? 'top_up' : 'esim_ready' }); void cache.invalidateQueries({ queryKey: ['esims'] }); void cache.invalidateQueries({ queryKey: ['orders'] }); }, [stage, fresh, kind, cache]);
  const paidFor = o?.payment, by = o?.payments[0]?.method, counted = useRef(false);
  useEffect(() => { const result = paidFor === 'paid' || paidFor === 'failed' || paidFor === 'cancelled' ? paidFor : null; if (!fresh || !result || !by || counted.current) return; counted.current = true; track({ name: 'payment_result', result, method: by }); }, [fresh, paidFor, by]);
  const home = () => { if (router.canDismiss()) router.dismissAll(); router.replace('/'); }, back = fresh ? home : goBack;
  if (q.isError && !o) return <Screen bar="Order" onBack={back}>{q.error instanceof ApiError && q.error.status === 404 ? <><SignInFirst title="We can’t open that order here">For your safety, an order opens only on the phone that placed it, or in your account.</SignInFirst><FindOrder /></> : <Failed what="We couldn’t load your order" retry={() => void q.refetch()} />}</Screen>;
  if (!o) return <Screen bar="Order" onBack={back}><Shape height={200} /><Shape height={320} /></Screen>;

  const p = toPlan(o.package), d = place ?? p.place, amount = formatMoney(o.totalMinor, o.currency), last = o.payments[0], how = last && methodName(last.method), topUp = o.kind === 'topup', done = o.stage === 'ready', paid = paidStage(o), refunding = o.stage === 'refund_in_progress' || o.stage === 'refunded', person = last?.status === 'submitted';
  const asked = o.refunds.find((r) => ['requested', 'processing', 'manual'].includes(r.status)), returned = o.refunds.filter((r) => r.status === 'completed').reduce((n, r) => n + r.amountMinor, 0), mine = esims.list?.filter((e) => e.order === o.number) ?? [], used = mine.length > 0 && mine.every((e) => e.usage && !['not_active', 'unavailable'].includes(e.usage.status)), touched = mine.some((e) => e.usage && !['not_active', 'unavailable'].includes(e.usage.status));
  // A link shows progress only. Until the emailed code is entered, the order number stands for its eSIMs.
  const locked = o.access === 'link', refs = o.esims?.length ? o.esims.map((e) => e.id) : [o.number];
  const send = async (reason: string) => { if (reason.trim().length < 5) { setErr('Tell us why in a few words'); return; } setBusy(true); setErr(''); try { await api.askRefund(o.number, reason.trim()); await cache.invalidateQueries({ queryKey: ['order', o.number] }); void cache.invalidateQueries({ queryKey: ['orders'] }); setAsking(false); } catch (e) { setErr(messageOf(e)); } setBusy(false); };
  const pay = () => router.push({ pathname: '/pay/[number]', params: { number: o.number } }), openEsim = (id: string, page: '/esims/[id]' | '/esims/[id]/install') => router.push({ pathname: page, params: { id } }), help = () => router.push({ pathname: '/support/contact', params: { order: o.number } });
  return (
    <Screen bar={`Order ${o.number}`} onBack={back} refresh={{ busy: false, go: () => void q.refetch() }}>
      <View style={[shared.soft, { borderRadius: corner.sheet, backgroundColor: color.white }]}><Scene place={d.code ?? o.package.destination.slug} height={96} style={{ borderTopLeftRadius: corner.sheet, borderTopRightRadius: corner.sheet }} /><View style={{ padding: space.edge, gap: space.m }}><T as="display" accessibilityLiveRegion="polite">{title}</T><View style={[shared.row, { gap: space.m }]}><PlaceMark d={d} size={30} /><T color={color.quiet} style={shared.fill}>{o.quantity > 1 ? `${o.quantity} × ` : ''}{p.name}, {p.days} days</T>{isTest(o) && <Badge tone="neutral">Test</Badge>}</View></View></View>
      {q.isError && <Notice tone="warn" title="This page may be out of date">We can’t reach SIMrayu right now. We’ll keep trying.</Notice>}
      <Card>
        {paid ? <Stop state="done" title={`Paid ${amount}${how ? ` with ${how}` : ''}`} /> :
          <Stop state={o.stage === 'payment_not_completed' && o.payment === 'failed' ? 'bad' : 'now'} title="Payment">{o.stage === 'checking_payment' ? <T color={color.quiet}>{person ? 'A person compares it with our records. We’ll email you when it’s done. Please don’t pay again.' : 'We don’t have a final answer yet. Please don’t pay again. We’ll keep checking and email you.'}</T> : o.stage === 'expired' ? <T color={color.quiet}>It wasn’t paid in time. You have not been charged.</T> : <><T color={color.quiet}>{paying(o) ? 'Finish paying in your browser, then come back here. We’ll see it by ourselves.' : o.stage === 'awaiting_payment' ? 'Your plan is ready when you are.' : 'You have not been charged. Your order is saved, so you can try again.'}</T><Button kind={paying(o) ? 'second' : 'main'} onPress={pay}>{paying(o) ? 'Open the payment again' : o.stage === 'awaiting_payment' ? 'Pay now' : 'Try again'}</Button></>}</Stop>}
        {refunding ? <Stop last state={o.stage === 'refunded' ? 'done' : 'now'} title={o.stage === 'refunded' ? 'Refund sent' : 'Refund started'}><T color={color.quiet}>{o.stage === 'refunded' ? `We returned ${formatMoney(returned, o.currency)}. Your bank or wallet may take a few days to show it.` : `We’ll return your money${how ? ` to your ${how}` : ''} and email you when it’s sent.`}</T></Stop>
          : !paid ? <Stop state="later" title={topUp ? 'We add your data' : 'We order your eSIM'} last={topUp} />
          : done ? <Stop state="done" title={topUp ? `${p.dataGb} GB added` : 'Your eSIM arrived'} last={topUp}>{topUp ? <><T color={color.quiet}>It’s now on your {d.name} eSIM. There is nothing to install.</T><Button onPress={() => openEsim(o.topUpFor!.order, '/esims/[id]')}>View your eSIM</Button></> : <T color={color.quiet}>We also sent it to {o.email}.</T>}</Stop>
          : o.stage === 'cannot_deliver' ? <Stop last state="bad" title="The supplier can’t provide it"><T color={color.quiet}>Your payment arrived, but we couldn’t get this plan. Your money is safe.</T>{asked ? <Notice tone="warn" title="Refund requested">A person approves each refund. We’ll email you when it’s sent.</Notice> : <>{err !== '' && <Notice tone="bad" title={err} />}{locked ? <Unlock order={o.number} why="Before you ask for the refund, we check that it’s you." /> : <Button busy={busy} onPress={() => void send('The supplier could not deliver this plan')}>{`Refund ${amount}`}</Button>}<Button kind="second" onPress={help}>Ask about another plan</Button></>}</Stop>
          : <Stop state="now" title="We order your eSIM"><T color={color.quiet}>{q.slow ? 'This is taking longer than usual. Your payment is safe. You can close the app and we’ll email you.' : 'Payment confirmed. This usually takes a moment.'}</T></Stop>}
        {!refunding && !topUp && o.stage !== 'cannot_deliver' && o.stage !== 'expired' && <>
          <Stop state={!done ? 'later' : used ? 'done' : 'now'} title={used ? 'Installed and used' : 'Install it on Wi-Fi'}>{done && !used && <><T color={color.quiet}>We’ll take you through it, one step at a time.</T>{refs.map((r, i) => <Button key={r} onPress={() => openEsim(r, '/esims/[id]/install')}>{refs.length > 1 ? `Install eSIM ${i + 1}` : 'Install'}</Button>)}</>}{done && refs.map((r, i) => <Button key={r} kind="second" onPress={() => openEsim(r, '/esims/[id]')}>{refs.length > 1 ? `See eSIM ${i + 1}` : 'See this eSIM'}</Button>)}</Stop>
          <Stop last state={used ? 'done' : 'later'} title={`Land in ${d.name} and connect`}>{done && !used && <T color={color.quiet}>Choose the eSIM for mobile data and switch on its roaming.</T>}</Stop></>}
      </Card>
      {asked && done && <Notice tone="warn" title="Refund requested">Please don’t install or use the eSIM while we check.</Notice>}
      <Section title="Details"><Card style={{ paddingVertical: space.s }}><Rows items={[['Placed', day(o.createdAt)], ['Amount charged', paid ? amount : person || o.stage === 'checking_payment' ? 'Being checked' : 'Nothing yet'], ...(o.discountMinor ? [['Discount', formatMoney(o.discountMinor, o.currency)] as [string, string]] : []), ...(o.display.currency !== o.currency ? [['Shown as', formatMoney(o.display.totalMinor, o.display.currency)] as [string, string]] : []), ...(returned ? [['Refunded', formatMoney(returned, o.currency)] as [string, string]] : []), ...(topUp ? [] : [['Days start', activation(p)] as [string, string]])]} /></Card></Section>
      <Menu items={[...(paid ? [{ icon: <ReceiptText size={22} color={color.forest} />, label: 'Receipt', go: () => router.push({ pathname: '/orders/[number]/receipt', params: { number: o.number } }) }] : []), ...(done && !topUp && !asked && !returned && !touched ? [{ icon: <Undo2 size={22} color={color.forest} />, label: 'Request a refund', go: () => { setErr(''); setAsking(true); } }] : []), { icon: <LifeBuoy size={22} color={color.forest} />, label: 'Get help with this order', go: help }]} />
      <Sheet open={asking} title="Request a refund" onClose={() => setAsking(false)}><T>You can ask within 30 days if no data has been used. A person checks each request.</T>{locked ? <Unlock order={o.number} why="First we check that it’s you." /> : <><Field label="Why would you like a refund?" multiline maxLength={500} value={why} error={err} onChangeText={setWhy} /><Button big busy={busy} onPress={() => void send(why)}>Send request</Button></>}</Sheet>
    </Screen>
  );
}
