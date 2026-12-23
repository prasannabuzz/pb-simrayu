'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BarSteps, Button, Card, Check, Input, Notice, Rows, cx } from '@simrayu/ui';
import { coupons, destinationBySlug, discounted, formatMoney, planById, type Currency } from '@simrayu/mock-data';
import { Page, Title } from '@/components/chrome';
import { DestinationIcon } from '@/components/shop';
import { useStore, type Method } from '@/lib/store';

const methods: { id: Method; note: string }[] = [
  { id: 'Khalti', note: 'Wallet or mobile banking. Charged in NPR.' },
  { id: 'eSewa', note: 'Wallet. Charged in NPR.' },
  { id: 'Bank transfer', note: 'A person checks each transfer, so delivery is not instant.' },
];
export function Checkout({ id, topUpFor }: { id: string; topUpFor?: string }) {
  const p = planById(id)!;
  const d = destinationBySlug(p.destination)!;
  const { currency, addOrder, order, ready } = useStore();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [method, setMethod] = useState<Method>('Khalti');
  const [okPhone, setOkPhone] = useState(false);
  const [okTerms, setOkTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [code, setCode] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; percent: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState('');
  const [held, setHeld] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setHeld(new Date(Date.now() + 15 * 60_000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })), []);
  const parent = topUpFor ? order(topUpFor) : undefined;
  useEffect(() => { if (parent) { setForm({ name: parent.name, email: parent.email, phone: parent.phone }); setOkPhone(true); } }, [parent?.id]);

  const inCur = (c: Currency) => { const full = p.price[c]; const r = coupon ? discounted(p.price, coupon.percent, p.costCents, p.floorCents, c) : { amount: full, limited: false }; return { full, ...r }; };
  const shown = inCur(currency), charge = inCur('NPR');

  const apply = () => {
    const c = coupons.find((x) => x.code === code.trim().toUpperCase());
    if (!c || c.status !== 'Active' || (c.code === 'GULF5' && !['ae', 'qa', 'sa', 'kw'].includes(d.code ?? '') && d.slug !== 'gulf')) { setCoupon(null); setCouponMsg('That code doesn’t work for this order.'); return; }
    setCoupon(c);
    setCouponMsg(discounted(p.price, c.percent, p.costCents, p.floorCents, 'NPR').limited ? 'Code added. This plan is already near its lowest price, so the discount is smaller.' : 'Code added.');
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const er: Record<string, string> = {};
    if (form.name.trim().length < 2) er.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) er.email = 'Enter an email address like name@example.com';
    if (form.phone.replace(/\D/g, '').length < 7 && !parent) er.phone = 'Enter a phone number we can reach you on';
    if (!okPhone) er.device = 'Confirm that the phone supports eSIM';
    if (!okTerms) er.terms = 'Agree to the terms to continue';
    setErrors(er);
    if (Object.keys(er).length) { requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return; }
    setBusy(true);
    const oid = `SR-${Math.floor(30000 + Math.random() * 60000)}`;
    addOrder({ id: oid, planId: p.id, ...form, method, amount: charge.amount, currency: 'NPR', shown: formatMoney(shown.amount, currency), created: new Date().toISOString().slice(0, 10), payment: 'pending', fulfilment: 'not_started', delivery: 'not_ready', usedGb: 0, extraGb: 0, topUpFor: parent?.id });
    router.push(`/pay/${oid}`);
  };
  const field = (k: keyof typeof form) => ({ value: form[k], error: errors[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }) });
  if (topUpFor && ready && !parent) return <Page narrow><Notice tone="bad" title="We can’t find the eSIM to top up">Open your order first, then choose “Add data”.</Notice></Page>;
  return (
    <Page>
      <div className="mb-8"><BarSteps steps={['Choose', 'Details', 'Pay', 'Connect']} current={1} /></div>
      <Title>{parent ? 'Add data' : 'Checkout'}</Title>
      {parent && <Notice className="mb-6" title={`Topping up order ${parent.id}`}>The new data goes to the eSIM already on your phone.</Notice>}
      <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-8">
          <Card as="section" className="space-y-4 p-5 sm:p-6"><h2 className="text-2xl">Your details</h2><p className="text-muted">No account needed. <Link href="/sign-in" className="font-semibold text-forest underline underline-offset-4">Sign in</Link> if you have one.</p>
            <Input label="Name" autoComplete="name" {...field('name')} /><Input label="Email" type="email" autoComplete="email" hint="Your eSIM goes here, so check it twice." {...field('email')} /><Input label="Phone" type="tel" autoComplete="tel" {...field('phone')} /></Card>
          <Card as="section" className="p-5 sm:p-6"><fieldset><legend className="font-display text-2xl font-bold text-pine">How would you like to pay?</legend><div className="mt-4 space-y-2.5">
            {methods.map((m) => <label key={m.id} className={cx('flex cursor-pointer items-center gap-4 rounded-[12px] border p-4', method === m.id ? 'border-forest bg-mist' : 'border-mint hover:border-forest/50')}><input type="radio" name="method" className="size-5 shrink-0 accent-forest" checked={method === m.id} onChange={() => setMethod(m.id)} /><span><span className="block font-semibold text-pine">{m.id}</span><span className="text-sm text-muted">{m.note}</span></span></label>)}
            <div className="flex items-center gap-4 rounded-[12px] border border-dashed border-forest/30 p-4 text-muted"><span><span className="block font-semibold">Visa or Mastercard</span><span className="text-sm">Not available yet. It needs a bank’s approval first.</span></span></div>
          </div></fieldset></Card>
          <Card as="section" className="space-y-3 p-5 sm:p-6"><h2 className="text-2xl">Two quick checks</h2>
            <div><Check label={<>The phone supports eSIM and isn’t locked. <Link href="/devices" target="_blank" className="font-semibold text-forest underline underline-offset-4">Check it (new tab)</Link></>} checked={okPhone} aria-invalid={!!errors.device || undefined} onChange={(e) => setOkPhone(e.target.checked)} />{errors.device && <p role="alert" className="mt-1 text-sm font-semibold text-danger">{errors.device}</p>}</div>
            <div><Check label={<>I agree to the <Link href="/policies/terms" target="_blank" className="font-semibold text-forest underline underline-offset-4">terms</Link> and <Link href="/policies/refunds" target="_blank" className="font-semibold text-forest underline underline-offset-4">refund policy</Link></>} checked={okTerms} aria-invalid={!!errors.terms || undefined} onChange={(e) => setOkTerms(e.target.checked)} />{errors.terms && <p role="alert" className="mt-1 text-sm font-semibold text-danger">{errors.terms}</p>}</div></Card>
        </div>
        <aside><Card className="p-6 lg:sticky lg:top-24">
          <h2 className="flex items-center gap-3 text-xl"><DestinationIcon d={d} size={32} />{p.name}</h2>
          <Rows className="mt-3" items={[['Lasts', `${p.days} days`], ['Supplier', p.supplier], ['Price', formatMoney(shown.full, currency)], ...(coupon ? [[`Code ${coupon.code}`, `– ${formatMoney(shown.full - shown.amount, currency)}`] as [string, string]] : []), ['Tax and fees', 'Included']]} />
          <div className="mt-3 flex items-end gap-2"><Input label="Discount code" value={code} onChange={(e) => setCode(e.target.value)} className="flex-1" /><Button variant="secondary" onClick={apply} disabled={!code.trim()}>Apply</Button></div>
          <p role="status" className={cx('mt-1.5 min-h-5 text-sm', coupon ? 'text-forest' : 'text-danger')}>{couponMsg}</p>
          <div className="mt-2 border-t border-mint pt-4"><p className="text-sm text-muted">You will be charged</p><p className="tnum font-display text-3xl font-extrabold text-pine">{formatMoney(charge.amount, 'NPR')}</p>{currency === 'USD' && <p className="mt-1 text-sm text-muted">Shown as {formatMoney(shown.amount, 'USD')}. {method} charges in NPR.</p>}</div>
          <Button type="submit" size="lg" disabled={busy} className="mt-5 w-full">{busy ? 'One moment' : method === 'Bank transfer' ? 'Get bank details' : `Pay with ${method}`}</Button>
          {held && <p className="mt-3 text-center text-sm text-muted">We’ll hold this price until {held}.</p>}
        </Card></aside>
      </form>
    </Page>
  );
}
