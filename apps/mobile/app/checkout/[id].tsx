import { formatMoney, methodLabel, methodNote, payLabel, planTitle, problem, toPlan } from '@simrayu/shop';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import { Card, Empty, Failed, Link, Notice, Section, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { Field, FormField, Problem, Tick } from '@/components/field';
import { PlaceMark } from '@/components/place-mark';
import { Screen, goBack } from '@/components/screen';
import { T } from '@/components/text';
import { useCustomer } from '@/features/account/queries';
import { useOrder } from '@/features/orders/queries';
import { usePlace } from '@/features/shop/queries';
import { track } from '@/lib/analytics';
import { ApiError, api, messageOf } from '@/lib/api';
import { clock } from '@/lib/dates';
import { done } from '@/lib/phone';
import { usePrefs } from '@/lib/prefs';
import { color, corner, shared, space } from '@/theme';

/** The price always comes from a quote, which the server holds for 15 minutes. A plan's own price is never charged. */
export default function Checkout() {
  const { id, topup, esim } = useLocalSearchParams<{ id: string; topup?: string; esim?: string }>(), into = topup && esim ? { order: topup, esim } : undefined, currency = usePrefs((p) => p.currency), customer = useCustomer(), parent = useOrder(topup ?? '').data;
  const [code, setCode] = useState(''), [typed, setTyped] = useState(''), [codeSays, setCodeSays] = useState(''), [picked, setPicked] = useState(''), [phoneOk, setPhoneOk] = useState(!!topup), [termsOk, setTermsOk] = useState(false), [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [was, setWas] = useState<number | null>(null), key = useRef({ quote: '', key: '' }), cache = useQueryClient(), paying = useRef(false);
  const quote = useQuery({ queryKey: ['quote', id, currency, code, topup ?? '', esim ?? ''], queryFn: () => api.quote(id, currency, code, into), staleTime: 14 * 60_000, gcTime: 0, placeholderData: keepPreviousData }), ways = useQuery({ queryKey: ['methods'], queryFn: api.methods });
  const q = quote.data, p = q && toPlan(q.package), place = usePlace(p?.place.slug), method = ways.data?.find((m) => m.code === picked) ?? ways.data?.[0], total = q && formatMoney(q.totalMinor, q.currency), slug = p?.place.slug;
  const { control, handleSubmit, reset, formState, setError: setFieldError } = useForm({ defaultValues: { name: customer?.name ?? '', email: customer?.email ?? '', phone: customer?.phone ?? '' } });
  useEffect(() => { if (parent) reset({ name: parent.name ?? '', email: parent.access === 'full' ? parent.email : '', phone: parent.phone ?? '' }); else if (customer) reset({ name: customer.name, email: customer.email, phone: customer.phone ?? '' }); }, [parent?.number, customer?.email]);
  useEffect(() => { if (slug) track({ name: 'checkout_started', place: slug }); }, [slug]);
  const fresh = quote.refetch, ends = q?.expiresAt, price = q?.totalMinor;
  /** A new price when the held one runs out. If it is different, the customer sees both before paying. */
  const renew = async () => { const next = await fresh(); if (next.data && price !== undefined && next.data.totalMinor !== price) setWas(price); return next.data; };
  useEffect(() => { if (!ends) return; const t = setTimeout(() => void renew(), Math.max(1000, Date.parse(ends) - Date.now())); return () => clearTimeout(t); }, [ends]);

  const applyCode = async (text = typed) => {
    const c = text.trim().toUpperCase(); if (!c) { setCode(''); setCodeSays(''); return; }
    try { const next = await api.quote(id, currency, c, into); setCode(c); setCodeSays(next.coupon?.reduced ? 'Code added. This plan is already near its lowest price, so the discount is smaller.' : 'Code added.'); }
    catch (e) { setCode(''); setCodeSays(messageOf(e)); }
  };
  const pay = handleSubmit(async (form) => {
    if (!phoneOk || !termsOk || !q || !method || paying.current || quote.isPlaceholderData) return;
    paying.current = true; setBusy(true); setError('');
    // One key for each quote: pressing twice, or trying again after a lost answer, gives the same order.
    if (key.current.quote !== q.id) key.current = { quote: q.id, key: api.newKey() };
    try { const o = await api.order(q.id, form, key.current.key); done(); void cache.invalidateQueries({ queryKey: ['orders'] }); router.replace({ pathname: '/pay/[number]', params: { number: o.number, method: method.code } }); }
    catch (e) {
      const c = e instanceof ApiError ? e.code : '';
      if (c === 'quote_expired' || c === 'quote_used' || c === 'key_reused') { const next = await renew(); setError(next && next.totalMinor === price ? 'We refreshed your price and it hasn’t changed. Press the button again to pay.' : 'The price has changed. Check it, then press the button again.'); }
      else if (c === 'coupon_used' || c === 'coupon_refused') { setCode(''); setTyped(''); setCodeSays(''); setError(`${c === 'coupon_used' ? 'That discount code has already been used.' : messageOf(e)} We removed it. Check the price, then press the button again to pay.`); }
      else {
        if (e instanceof ApiError) for (const k of ['name', 'email', 'phone'] as const) if (e.fields[k]) setFieldError(k, { message: e.fields[k] });
        setError(`${messageOf(e)} You have not been charged.`);
      }
      paying.current = false; setBusy(false);
    }
  }, () => AccessibilityInfo.announceForAccessibility('Some details need your attention'));
  const bar = topup ? 'Add data' : 'Checkout', formBad = Object.keys(formState.errors).length > 0, missing = !tried ? '' : formBad ? 'Check your contact details above.' : !phoneOk && !termsOk ? 'Tick the two boxes above to continue.' : !phoneOk || !termsOk ? 'Tick the box above to continue.' : '';
  if (quote.isError && !q) return <Screen close bar={bar}>{quote.error instanceof ApiError && quote.error.status === 404 ? <Empty title="This plan isn’t on sale now" action={<Button onPress={goBack}>See other plans</Button>}>You have not been charged.</Empty> : <Failed what="We couldn’t get your price" retry={() => void quote.refetch()} />}</Screen>;
  if (!q || !p) return <Screen close bar={bar}><Shape height={110} /><Shape height={280} /><Shape height={200} /></Screen>;
  return (
    <Screen close bar={bar} foot={<>{missing !== '' && <Problem>{missing}</Problem>}<View style={[shared.row, { justifyContent: 'space-between', flexWrap: 'wrap', columnGap: space.m }]}><T as="label">You will be charged</T><T as="title" style={shared.figures} accessibilityLiveRegion="polite">{total}</T></View><Button big busy={busy || quote.isPlaceholderData} disabled={!method} onPress={() => { setTried(true); void pay(); }}>{payLabel(method)}</Button></>}>
      <Card tone="pine" style={{ gap: space.m }}><View style={[shared.row, { gap: space.m }]}><PlaceMark d={place ?? p.place} /><View style={shared.fill}><T as="heading" color={color.white}>{p.place.name}</T><T color={color.mint}>{planTitle(p)}{p.voiceMin ? ' + calls' : ''}, {p.days} days</T></View></View><T as="small" color={color.mint}>{q.display.currency === 'USD' ? `Shown as ${formatMoney(q.display.totalMinor, 'USD')}. You pay in NPR. ` : ''}Tax and fees included. We’ll hold this price until {clock(q.expiresAt)}.</T></Card>
      {topup && <Notice title={`For the eSIM in order ${topup}`}>The new data goes to the eSIM already on your phone. There is nothing to install.</Notice>}
      {was !== null && was !== q.totalMinor && <Notice tone="warn" title={`The price is now ${total}`}>{`It was ${formatMoney(was, q.currency)}. The time we held it ran out.`}</Notice>}
      <Section title="Where should we send it?"><Card style={{ gap: space.l }}>
        <FormField control={control} name="name" rule={(v) => problem('name', v)} label="Name" autoComplete="name" textContentType="name" />
        <FormField control={control} name="email" rule={(v) => problem('email', v)} label="Email" hint="Your eSIM goes here, so check it twice." autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" />
        <FormField control={control} name="phone" rule={(v) => problem('phone', v)} label="Phone" autoComplete="tel" keyboardType="phone-pad" textContentType="telephoneNumber" />
        {!customer && !topup && <View><T color={color.quiet}>No account needed.</T><Link onPress={() => router.push('/sign-in')}>Sign in if you have one</Link></View>}
      </Card></Section>
      <Section title="How would you like to pay?">{ways.isError && !ways.data ? <Failed what="We couldn’t load the ways to pay" retry={() => void ways.refetch()} /> : !ways.data ? <Shape count={3} /> : !ways.data.length ? <Notice tone="bad" title="No way to pay is working right now">Please try again later.</Notice> :
        <View accessibilityRole="radiogroup" style={{ gap: space.m }}>{ways.data.map((m) => { const on = m.code === method?.code; return <Pressable key={m.code} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${methodLabel(m)}. ${methodNote(m) ?? ''}`} onPress={() => setPicked(m.code)} style={[shared.row, s.way, on && { backgroundColor: color.mint, borderColor: color.pine }]}><View style={[s.dot, on && { borderColor: color.pine }]}>{on && <View style={s.in} />}</View><View style={shared.fill}><T as="label" style={{ fontSize: 17 }}>{methodLabel(m)}</T><T as="small" color={on ? color.pine : undefined}>{methodNote(m)}</T></View></Pressable>; })}</View>}</Section>
      <Section title="Ready to go?"><Card style={{ gap: space.m }}>
        <View style={{ gap: space.s }}><Field label="Discount code (if you have one)" value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} returnKeyType="done" onSubmitEditing={(e) => void applyCode(e.nativeEvent.text)} /><Button kind="second" onPress={() => void applyCode()} style={{ alignSelf: 'flex-start' }}>Use code</Button>{codeSays !== '' && <T accessibilityLiveRegion="polite" color={code ? color.forest : color.danger}>{codeSays}{q.discountMinor > 0 && code ? ` It takes off ${formatMoney(q.discountMinor, q.currency)}.` : ''}</T>}</View>
        <Tick label="The phone supports eSIM and isn’t locked to a carrier" checked={phoneOk} onChange={setPhoneOk} error={tried && !phoneOk ? 'Confirm that the phone supports eSIM' : ''}><Link onPress={() => router.push('/devices')}>Check a phone</Link></Tick>
        <Tick label="I agree to the terms and the refund policy" checked={termsOk} onChange={setTermsOk} error={tried && !termsOk ? 'Agree to the terms to continue' : ''}><View style={[shared.row, { gap: space.l }]}><Link onPress={() => router.push({ pathname: '/policies/[slug]', params: { slug: 'terms' } })}>Terms</Link><Link onPress={() => router.push({ pathname: '/policies/[slug]', params: { slug: 'refunds' } })}>Refund policy</Link></View></Tick>
      </Card></Section>
      {error !== '' && <Notice tone="bad" title="Your order wasn’t placed">{error}</Notice>}
    </Screen>
  );
}
const s = StyleSheet.create({ way: { backgroundColor: color.white, borderWidth: 2, borderColor: color.white, borderRadius: corner.input, padding: space.l, gap: space.m, minHeight: 64 }, dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: color.quiet, alignItems: 'center', justifyContent: 'center' }, in: { width: 12, height: 12, borderRadius: 6, backgroundColor: color.pine } });
