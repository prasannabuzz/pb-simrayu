import { BANK, formatMoney, methodLabel, methodNote, payLabel, type Method, type Started } from '@simrayu/shop';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Card, Empty, Failed, Notice, Rows, Section, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { Screen } from '@/components/screen';
import { Pick, Sheet } from '@/components/sheet';
import { T } from '@/components/text';
import { useOrder } from '@/features/orders/queries';
import { track } from '@/lib/analytics';
import { api, messageOf } from '@/lib/api';
import { color, space } from '@/theme';

type Bank = Extract<Started['action'], { kind: 'bank_transfer' }>;
/** Paying for an order that exists. The payment company's page opens over the app, and only the server's answer counts. */
export default function Pay() {
  const { number, method: asked } = useLocalSearchParams<{ number: string; method?: string }>(), cache = useQueryClient(), order = useOrder(number), o = order.data, ways = useQuery({ queryKey: ['methods'], queryFn: api.methods });
  const [picked, setPicked] = useState(asked ?? ''), [page, setPage] = useState<Method | null>(null), [bank, setBank] = useState<Bank | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), begun = useRef(false);
  const method = ways.data?.find((m) => m.code === picked) ?? ways.data?.[0];
  const see = () => { void cache.invalidateQueries(); router.replace({ pathname: '/orders/[number]', params: { number, fresh: '1' } }); };
  const start = async (m: Method) => {
    if (busy) return;
    setBusy(true); setError('');
    try { const { action } = await api.startPayment(number, m.code); if (action.kind === 'bank_transfer') setBank(action); else setPage(m); }
    catch (e) { setError(messageOf(e)); }
    setBusy(false);
  };
  // Coming from checkout, the way to pay is already chosen. It starts once, and is never repeated by itself.
  useEffect(() => { if (asked && method && o?.stage === 'awaiting_payment' && !begun.current) { begun.current = true; void start(method); } }, [asked, method, o?.stage]);
  if (order.isError && !o) return <Screen close bar="Payment"><Failed what="We couldn’t load your order" retry={() => void order.refetch()} /></Screen>;
  if (!o) return <Screen close bar="Payment"><Shape height={140} /><Shape count={3} /></Screen>;
  if (o.stage !== 'awaiting_payment' && o.stage !== 'payment_not_completed') return <Screen close bar="Payment"><Empty title={o.stage === 'expired' ? 'This order has closed' : 'This order already has a payment'} action={<Button onPress={see}>View order</Button>}>{o.stage === 'expired' ? 'It wasn’t paid in time. You have not been charged.' : 'You won’t be charged twice.'}</Empty></Screen>;
  if (bank) return <Transfer number={number} amount={formatMoney(o.totalMinor, o.currency)} to={bank} test={o.environment !== 'production'} done={see} other={() => setBank(null)} />;
  const finish = (result: 'paid' | 'failed' | 'cancelled' | 'checking') => { api.pretend(number, result); track({ name: 'payment_result', result, method: page?.code ?? '' }); setPage(null); see(); };
  return (
    <Screen close bar="Payment" title="How would you like to pay?" sub={`Order ${o.number}. ${o.package.title}, ${o.package.days} days.`} foot={<Button big busy={busy} disabled={!method} onPress={() => method && void start(method)}>{payLabel(method)}</Button>}>
      <Card><T color={color.quiet}>To pay</T><T as="display">{formatMoney(o.totalMinor, o.currency)}</T></Card>
      {error !== '' && <Notice tone="bad" title="We couldn’t open that payment">{`${error} You have not been charged. Try again, or choose another way to pay.`}</Notice>}
      {!ways.data ? <Shape count={3} /> : <Card><Pick value={method?.code} options={ways.data.map((m) => ({ value: m.code, label: methodLabel(m), note: methodNote(m) }))} onPick={setPicked} /></Card>}
      <Sheet open={!!page} title={`${page ? methodLabel(page) : ''} (sample)`} onClose={() => finish('checking')}>
        <Notice tone="warn" title={`${page ? methodLabel(page) : ''}’s own page opens here`}>This is a stand-in. No money moves. Choose what should happen.</Notice>
        <Button big onPress={() => finish('paid')}>Pretend it was paid</Button><Button kind="second" onPress={() => finish('failed')}>Pretend it failed</Button><Button kind="second" onPress={() => finish('cancelled')}>Pretend to cancel</Button><Button kind="quiet" onPress={() => finish('checking')}>Pretend there is no answer yet</Button>
      </Sheet>
    </Screen>
  );
}
function Transfer({ number, amount, to, test, done, other }: { number: string; amount: string; to: Bank; test: boolean; done: () => void; other: () => void }) {
  const [ref, setRef] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const send = async () => { if (ref.trim().length < 4) { setErr('Enter the transaction number from your bank'); return; } setBusy(true); setErr(''); try { await api.sendTransfer(number, ref.trim()); done(); } catch (e) { setErr(messageOf(e)); setBusy(false); } };
  return (
    <Screen close bar="Payment" title="Pay by bank transfer" sub="Send the exact amount and use the reference below." foot={<Button big busy={busy} onPress={() => void send()}>I’ve sent the transfer</Button>}>
      {test && <Notice tone="warn" title="Sample: do not send money">These are not real bank details.</Notice>}
      <Card style={{ paddingVertical: space.s }}><Rows items={[['Amount', amount], ['Reference', to.reference], ['Bank', to.account.bank], ['Branch', to.account.branch], ['Account name', to.account.name], ['Account number', to.account.number], ['Transfers are checked', to.account.hours]]} /></Card>
      <Section title="After you’ve paid"><Card style={{ gap: space.m }}><Field label="Bank transaction number" hint="It’s on the receipt from your bank." value={ref} error={err} onChangeText={setRef} autoCorrect={false} /><View style={{ alignItems: 'flex-start' }}><Button kind="quiet" onPress={other}>Pay another way</Button></View></Card></Section>
    </Screen>
  );
}
