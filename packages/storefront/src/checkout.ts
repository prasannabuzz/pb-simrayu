'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { coupons, destinationBySlug, discounted, formatMoney, planById, type Currency } from '@simrayu/mock-data';
import { useStore, type Method } from './store';

export const fields = { name: 'Name', email: 'Email', phone: 'Phone' } as const;
export type Field = keyof typeof fields;
/** What is wrong with one answer, or an empty string. */
export const problem = (k: Field, v: string) => k === 'name' ? (v.trim().length < 2 ? 'Enter your name' : '') : k === 'email' ? (/^\S+@\S+\.\S+$/.test(v.trim()) ? '' : 'Enter an email address like name@example.com') : v.replace(/\D/g, '').length < 7 ? 'Enter a phone number we can reach you on' : '';

/** Checkout rules without a layout. Each concept draws it in their own way. */
export function useCheckout(id: string, topUpFor?: string) {
  const p = planById(id)!, d = destinationBySlug(p.destination)!;
  const { currency, addOrder, order, ready } = useStore(), router = useRouter();
  const [form, setForm] = useState<Record<Field, string>>({ name: '', email: '', phone: '' });
  const [okPhone, setOkPhone] = useState(false), [okTerms, setOkTerms] = useState(false);
  const [coupon, setCoupon] = useState<{ code: string; percent: number } | null>(null), [couponMsg, setCouponMsg] = useState('');
  const [held, setHeld] = useState(''), [busy, setBusy] = useState<Method | null>(null);
  useEffect(() => setHeld(new Date(Date.now() + 15 * 60_000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })), []);
  const parent = topUpFor ? order(topUpFor) : undefined;
  useEffect(() => { if (parent) { setForm({ name: parent.name, email: parent.email, phone: parent.phone }); setOkPhone(true); } }, [parent?.id]);
  const inCur = (c: Currency) => { const full = p.price[c]; return { full, ...(coupon ? discounted(p.price, coupon.percent, p.costCents, p.floorCents, c) : { amount: full, limited: false }) }; };
  const shown = inCur(currency), charge = inCur('NPR');
  const applyCode = (code: string) => {
    const c = coupons.find((x) => x.code === code.trim().toUpperCase());
    if (!c || c.status !== 'Active' || (c.code === 'GULF5' && !['ae', 'qa', 'sa', 'kw'].includes(d.code ?? '') && d.slug !== 'gulf')) { setCoupon(null); setCouponMsg('That code doesn’t work for this order.'); return; }
    setCoupon(c); setCouponMsg(discounted(p.price, c.percent, p.costCents, p.floorCents, 'NPR').limited ? 'Code added. This plan is already near its lowest price, so the discount is smaller.' : 'Code added.');
  };
  const problems = () => {
    const er: Record<string, string> = {};
    for (const k of ['name', 'email', 'phone'] as const) { const m = k === 'phone' && parent ? '' : problem(k, form[k]); if (m) er[k] = m; }
    if (!okPhone) er.device = 'Confirm that the phone supports eSIM';
    if (!okTerms) er.terms = 'Agree to the terms to continue';
    return er;
  };
  /** Saves the order and opens the payment page. Returns the new order number, or null if something is missing. */
  const pay = (method: Method) => {
    if (busy || Object.keys(problems()).length) return null;
    setBusy(method);
    const oid = `SR-${Math.floor(30000 + Math.random() * 60000)}`;
    addOrder({ id: oid, planId: p.id, ...form, email: form.email.trim(), method, amount: charge.amount, currency: 'NPR', shown: formatMoney(shown.amount, currency), created: new Date().toISOString().slice(0, 10), payment: 'pending', fulfilment: 'not_started', delivery: 'not_ready', usedGb: 0, extraGb: 0, topUpFor: parent?.id });
    router.push(`/pay/${oid}`);
    return oid;
  };
  const priceNote = `${coupon ? `Code ${coupon.code} takes off ${formatMoney(shown.full - shown.amount, currency)}. ` : ''}${currency === 'USD' ? `Shown as ${formatMoney(shown.amount, 'USD')}. All three ways charge in NPR. ` : ''}Tax and fees included.${held ? ` We’ll hold this price until ${held}.` : ''}`;
  return { p, d, form, setForm, okPhone, setOkPhone, okTerms, setOkTerms, coupon, couponMsg, applyCode, problems, pay, busy, parent, missingParent: !!topUpFor && ready && !parent, total: formatMoney(charge.amount, 'NPR'), priceNote };
}
