'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, BANK, messageOf, type Method, type Order, type Quote, type Started } from './api';
import { formatMoney } from './plans';
import { dropFriendCode, friendCode, keepToken, tokenFor, useStore } from './store';

export const fields = { name: 'Name', email: 'Email', phone: 'Phone' } as const;
export type Field = keyof typeof fields;
/** What is wrong with one answer, or an empty string. The API checks again. */
export const problem = (k: Field, v: string) => k === 'name' ? (v.trim().length < 2 ? 'Enter your name' : '') : k === 'email' ? (/^\S+@\S+\.\S+$/.test(v.trim()) ? '' : 'Enter an email address like name@example.com') : v.replace(/\D/g, '').length < 7 ? 'Enter a phone number we can reach you on' : '';

const isCode = (e: ApiError) => e.code === 'bad_coupon' || e.code === 'coupon_refused';
export function useMethods() {
  const [methods, setMethods] = useState<Method[] | null>(null), [failed, setFailed] = useState('');
  const load = useCallback(() => { setFailed(''); api<Method[]>('/payment-methods?currency=NPR').then(setMethods, (e) => setFailed(messageOf(e))); }, []);
  useEffect(load, [load]);
  return { methods, failed, load };
}
/** Starts a payment and leaves for the payment page. A bank transfer stays here, and /pay shows the account to send it to. */
export async function startPayment(number: string, method: string): Promise<'left' | 'bank'> {
  const { action } = await api<Started>(`/orders/${number}/payments`, { body: { method }, token: tokenFor(number) });
  if (action.kind === 'bank_transfer') return 'bank';
  if (action.kind === 'form') {
    // eSewa takes a signed form instead of a link.
    const form = Object.assign(document.createElement('form'), { method: 'POST', action: action.url, hidden: true });
    for (const [name, value] of Object.entries(action.fields)) form.append(Object.assign(document.createElement('input'), { type: 'hidden', name, value }));
    document.body.append(form);
    form.submit();
  } else location.assign(action.url);
  return 'left';
}

/** Checkout rules without a layout. The price always comes from a quote, which the API holds for 15 minutes. */
export function useCheckout(id: string, topUpFor?: string) {
  const { currency, customer, ready } = useStore(), router = useRouter();
  const [form, setForm] = useState<Record<Field, string>>({ name: '', email: '', phone: '' }), touched = useRef(false);
  const [okPhone, setOkPhone] = useState(false), [okTerms, setOkTerms] = useState(false);
  const [parent, setParent] = useState<Order | null>(null), [missingParent, setMissing] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null), [quoteError, setQuoteError] = useState<{ message: string; gone: boolean } | null>(null);
  const [code, setCode] = useState(''), [couponMsg, setCouponMsg] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  // One key for each quote, so pressing Pay twice, or coming back and pressing it again, gives the same order.
  const key = useRef({ quote: '', key: '' }), paying = useRef(false), latest = useRef(0);

  useEffect(() => { if (customer && !touched.current && !topUpFor) setForm({ name: customer.name, email: customer.email, phone: customer.phone ?? '' }); }, [customer, topUpFor]);
  useEffect(() => {
    if (!topUpFor || !ready) return;
    api<Order>(`/orders/${encodeURIComponent(topUpFor)}`, { token: tokenFor(topUpFor) }).then((o) => {
      if (!o.esims?.length) return setMissing(true);
      setParent(o); setForm({ name: o.name ?? '', email: o.email, phone: o.phone ?? '' }); setOkPhone(true);
    }, () => setMissing(true));
  }, [topUpFor, ready]);
  // The browser's Back button can bring this page back exactly as it was left, with the button still busy.
  useEffect(() => { const f = (e: PageTransitionEvent) => { if (e.persisted) { paying.current = false; setBusy(false); } }; addEventListener('pageshow', f); return () => removeEventListener('pageshow', f); }, []);

  const esim = parent?.esims?.[0]?.id;
  const ask = useCallback(async (coupon: string): Promise<Quote> => {
    const n = ++latest.current;
    const q = await api<Quote>(topUpFor ? `/orders/${topUpFor}/esims/${esim}/top-up-quotes` : '/quotes', { body: { packageSlug: id, displayCurrency: currency, ...(coupon && { coupon }) }, token: topUpFor && tokenFor(topUpFor) });
    if (n === latest.current) setQuote(q); // An older answer must not replace a newer one.
    return q;
  }, [id, currency, topUpFor, esim]);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!ready || (topUpFor && !esim)) return;
    setQuoteError(null);
    ask(code).catch((e) => {
      if (e instanceof ApiError && isCode(e)) { setCode(''); setCouponMsg('That code no longer works, so it was removed.'); return; }
      setQuoteError({ message: messageOf(e), gone: e instanceof ApiError && e.status === 404 });
    });
  }, [ask, ready, topUpFor, esim, code, round]);
  // A fresh price once this one lapses.
  useEffect(() => { if (!quote) return; const t = setTimeout(() => setRound((n) => n + 1), Math.max(1000, Date.parse(quote.expiresAt) - Date.now())); return () => clearTimeout(t); }, [quote]);

  const applyCode = async (typed: string, added = 'Code added.') => {
    const c = typed.trim().toUpperCase();
    try { const q = await ask(c); setCode(c); setCouponMsg(q.coupon?.reduced ? `${added} This plan is already near its lowest price, so the discount is smaller.` : added); return true; }
    catch (e) { setCouponMsg(e instanceof ApiError && e.code === 'bad_coupon' ? 'That code doesn’t work for this order.' : messageOf(e)); if (code) setCode(''); return false; }
  };
  // Someone who came through a friend's link gets the discount without typing. A code that is refused is not tried again.
  const tried = useRef(false);
  useEffect(() => {
    const c = friendCode();
    if (!ready || topUpFor || tried.current || !c) return;
    tried.current = true;
    applyCode(c, 'Your friend’s code is added.').then((ok) => { if (!ok) { dropFriendCode(); setRound((n) => n + 1); } });
  }, [ready, topUpFor]);
  const problems = () => {
    const er: Record<string, string> = {};
    for (const k of ['name', 'email', 'phone'] as const) { const m = problem(k, form[k]); if (m) er[k] = m; }
    if (!okPhone) er.device = 'Confirm that the phone supports eSIM';
    if (!okTerms) er.terms = 'Agree to the terms to continue';
    return er;
  };
  /** Places the order and goes to pay. Returns problems with the answers, if the API found any. */
  const pay = async (method: string): Promise<Record<string, string>> => {
    if (paying.current || !quote) return {};
    paying.current = true; setBusy(true); setError('');
    const stop = (message: string) => { setError(message); paying.current = false; setBusy(false); };
    try {
      if (key.current.quote !== quote.id) key.current = { quote: quote.id, key: crypto.randomUUID() };
      const o = await api<{ number: string; accessToken: string }>('/orders', { body: { quoteId: quote.id, ...form, phoneSupportsEsim: okPhone, acceptsTerms: okTerms }, key: key.current.key });
      keepToken(o.number, o.accessToken); dropFriendCode();
      // The order exists now. If the payment cannot start, its own page offers another try instead of a second order.
      const where = await startPayment(o.number, method).catch(() => 'problem' as const);
      if (where !== 'left') router.push(`/pay/${o.number}${where === 'problem' ? '?problem=1' : ''}`);
    } catch (e) {
      const c = e instanceof ApiError ? e.code : '';
      if (c === 'quote_expired' || c === 'key_reused' || c === 'quote_used') {
        const was = quote.totalMinor;
        try { const q = await ask(code); stop(q.totalMinor === was ? 'We refreshed your price and it hasn’t changed. Press the button again to pay.' : `The price is now ${formatMoney(q.totalMinor, q.currency)}. Check it, then press the button again to pay.`); } catch (x) { stop(messageOf(x)); }
      } else if (c === 'coupon_used') { setCode(''); setCouponMsg(''); stop('That discount code has already been used, so we removed it. Check the price, then press the button again to pay.'); }
      else if (c === 'coupon_refused') { setCode(''); setCouponMsg(''); dropFriendCode(); stop(`${messageOf(e)} We removed it. Check the price, then press the button again to pay.`); }
      else { stop(messageOf(e)); if (e instanceof ApiError) return e.fields; }
    }
    return {};
  };

  const charged = quote && formatMoney(quote.totalMinor, quote.currency), until = quote && new Date(quote.expiresAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const priceNote = quote && `${quote.coupon ? `Code ${quote.coupon.code} takes off ${formatMoney(quote.discountMinor, quote.currency)}. ` : ''}${quote.display.currency === 'USD' ? `Shown as ${formatMoney(quote.display.totalMinor, 'USD')}. You pay in NPR. ` : ''}Tax and fees included. We’ll hold this price until ${until}.`;
  return {
    form, setForm: (f: Record<Field, string>) => { touched.current = true; setForm(f); }, okPhone, setOkPhone, okTerms, setOkTerms, coupon: quote?.coupon ?? null, couponMsg, applyCode, problems, pay, busy, error,
    parent, missingParent, quote, quoteError, retryQuote: () => setRound((n) => n + 1), total: charged, priceNote,
  };
}
export { BANK };
