'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { CircleCheck, Star } from 'lucide-react';
import { Page } from '@/components/chrome';
import { ResultIcon } from '@/components/field';
import { Button, ButtonLink, Card, Check, Empty, Input, Notice, Textarea, cx } from '@/components/kit';
import { api, ApiError, messageOf, type FeedbackForm } from '@/lib/api';
import { useOrder } from '@/lib/order';
import { tokenFor } from '@/lib/store';

const h1 = 'text-4xl leading-tight outline-none', WORDS = ['Bad', 'Poor', 'Okay', 'Good', 'Great'];
/** Five radio buttons that look like stars, so the arrow keys and screen readers work as usual. */
function Stars({ value, error, onChange }: { value: number; error?: string; onChange: (n: number) => void }) {
  const id = useId();
  return (
    <fieldset aria-describedby={error ? id : undefined}><legend className="mb-2 font-semibold text-pine">Your rating</legend>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1"><div className="-ml-1.5 flex">{WORDS.map((w, i) => (
        <label key={w} className="grid size-12 cursor-pointer place-items-center rounded-[12px] hover:bg-mint has-focus-visible:outline-3 has-focus-visible:outline-emerald"><input type="radio" name="rating" className="sr-only" checked={value === i + 1} onChange={() => onChange(i + 1)} aria-label={`${i + 1} of 5, ${w}`} /><Star aria-hidden size={34} strokeWidth={1.6} className={cx(i < value ? 'fill-emerald text-forest' : 'text-pine/50')} /></label>))}</div>
        <span aria-hidden className="font-semibold text-pine">{WORDS[value - 1]}</span></div>
      {error && <p id={id} role="alert" className="mt-1.5 text-[15px] font-medium text-danger">{error}</p>}
    </fieldset>
  );
}

export function GiveFeedback({ number }: { number: string }) {
  const { ready, order, missing, error } = useOrder(number), [form, setForm] = useState<FeedbackForm | null>(null), [failed, setFailed] = useState('');
  const [f, setF] = useState({ rating: 0, text: '', share: false, name: '' }), [errs, setErrs] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [done, setDone] = useState(false), heading = useRef<HTMLHeadingElement>(null);
  const up = (p: Partial<typeof f>) => setF((now) => ({ ...now, ...p })), id = order?.number;
  useEffect(() => { if (id) api<FeedbackForm>(`/orders/${id}/feedback`, { token: tokenFor(id) }).then(setForm, (e) => setFailed(messageOf(e))); }, [id]);
  useEffect(() => { if (done) heading.current?.focus(); }, [done]);
  const send = async () => {
    if (!f.rating) { setErrs({ rating: 'Choose from 1 to 5 stars' }); return; }
    setBusy(true); setErrs({}); setFailed('');
    try { await api(`/orders/${id}/feedback`, { body: { ...f, name: f.share ? f.name : '' }, token: tokenFor(id!) }); setDone(true); }
    catch (e) { if (e instanceof ApiError && Object.keys(e.fields).length) setErrs(e.fields); else setFailed(messageOf(e)); }
    setBusy(false);
  };
  if (missing) return <Page narrow><Empty page title="We can’t open that form here" action={<div className="flex flex-wrap justify-center gap-2"><ButtonLink href="/track">Find my order</ButtonLink><ButtonLink href="/sign-in" variant="secondary">Sign in</ButtonLink></div>}>Use the whole link from our email, or open the order from your account.</Empty></Page>;
  if (!ready || !order || !form) return <Page narrow><p role="status" className="text-muted">{failed || error || 'Loading'}</p></Page>;
  const help = <ButtonLink href={`/contact?order=${order.number}`} variant="secondary">Contact us</ButtonLink>;
  if (done || form.state === 'sent') return <Page narrow><Card><ResultIcon><CircleCheck size={28} /></ResultIcon><h1 ref={heading} tabIndex={-1} className={h1}>Thank you</h1><p className="mt-2 text-lg text-muted">{!done ? 'You already told us about this trip.' : f.share ? 'We have your feedback. A person reads each comment before it can appear on the website.' : 'We have your feedback. Only our team can see it.'}</p><p className="mt-4 text-lg text-muted">Did something go wrong? Write to us, so a person can help.</p><div className="mt-6 flex flex-wrap gap-2"><ButtonLink href="/destinations">Find a plan</ButtonLink>{help}</div></Card></Page>;
  if (form.state === 'closed') return <Page narrow><Empty page title="This order can’t be rated" action={help}>You can rate an eSIM once it is delivered. Write to us if you need help with this order.</Empty></Page>;
  return (
    <Page narrow><h1 className={h1}>How was your eSIM for {form.place}?</h1><p className="mt-2 mb-6 text-lg text-muted">It takes a minute, and helps us do better.</p>
      <Card><form noValidate className="space-y-6" onSubmit={(e) => { e.preventDefault(); if (!busy) void send(); }}>
        <Stars value={f.rating} error={errs.rating} onChange={(rating) => { up({ rating }); setErrs(({ rating: _, ...rest }) => rest); }} />
        <Textarea label="What went well, or didn’t?" hint={f.share ? `${f.text.length} of 600 characters` : 'You can leave this empty.'} rows={5} maxLength={600} value={f.text} error={errs.text} onChange={(e) => up({ text: e.target.value })} />
        <div className="rounded-card bg-mint p-5"><p className="mb-3 font-semibold text-pine">May others read it? You can say no.</p>
          <Check label={form.agreement} checked={f.share} onChange={(e) => up({ share: e.target.checked })} />
          {f.share && <Input className="mt-4" label="Name to show" hint="A first name is enough." placeholder="Maya S." autoComplete="off" maxLength={60} value={f.name} error={errs.name} onChange={(e) => up({ name: e.target.value })} />}</div>
        {failed && <Notice tone="bad">{failed}</Notice>}
        <Button type="submit" size="lg" disabled={busy}>Send feedback</Button>
      </form></Card></Page>
  );
}
