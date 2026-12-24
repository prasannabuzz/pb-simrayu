'use client';
import { useState } from 'react';
import { Button, Card, Input, Notice, Textarea } from '@/components/kit';
import { Select } from '@/components/dropdown';
import { Page, Title } from '@/components/chrome';
import { ApiError, api, messageOf } from '@/lib/api';
import { useStore } from '@/lib/store';
const topics = ['My eSIM isn’t working', 'A payment', 'A refund or cancellation', 'Choosing a plan', 'Something else'].map((x) => ({ value: x, label: x }));
export function ContactForm({ order, ticket }: { order: string; ticket: string }) {
  const { customer } = useStore(), [about, setAbout] = useState(topics[0].value), [number, setNumber] = useState(order), [typed, setEmail] = useState<string | null>(null), email = typed ?? customer?.email ?? '';
  const [msg, setMsg] = useState(''), [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [sent, setSent] = useState('');
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) bad.email = 'Enter an email address like name@example.com';
    if (msg.trim().length < 10) bad.message = 'Add a little more detail';
    setErr(bad); if (Object.keys(bad).length || busy) return;
    setBusy(true);
    try { setSent((await api<{ number: string }>('/support', { body: { topic: about, email, orderNumber: number, message: msg, ticket } })).number); }
    catch (x) { const known = x instanceof ApiError ? x.fields : {}; setErr(Object.keys(known).some((k) => ['email', 'message', 'orderNumber'].includes(k)) ? known : { form: messageOf(x) }); }
    setBusy(false);
  };
  return <Page><Title sub="Tell us what’s happening and we’ll help you fix it.">Contact us</Title><div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]"><Card className="border-0!">{sent ? <div role="status"><Notice title="We have your message">Your reference is <strong>{sent}</strong>. A person will read it and answer to {email.trim()}.</Notice></div> : <form noValidate className="space-y-4" onSubmit={send}>{ticket ? <Notice title={`Answering ${ticket}`}>Use the same email address as before, so we can add this to your earlier message.</Notice> : <Select label="What’s it about?" value={about} options={topics} onChange={setAbout} />}<Input label="Email" type="email" autoComplete="email" value={email} error={err.email} onChange={(e) => setEmail(e.target.value)} />{!ticket && <Input label="Order number (if you have one)" maxLength={40} value={number} error={err.orderNumber} onChange={(e) => setNumber(e.target.value)} />}<Textarea label="What happened?" maxLength={4000} value={msg} error={err.message} onChange={(e) => setMsg(e.target.value)} />{err.form && <p role="alert" className="font-semibold text-danger">{err.form}</p>}<Button type="submit" size="lg" disabled={busy}>{busy ? 'Sending' : 'Send message'}</Button></form>}</Card>
    <div className="space-y-6"><section><h2 className="text-2xl">WhatsApp</h2><p className="mt-1 text-muted">The number appears here once the business account is approved.</p></section><section><h2 className="text-2xl">Email and phone</h2><p className="mt-1 text-muted">To be confirmed before launch, along with support hours.</p></section><section><h2 className="text-2xl">Already travelling?</h2><p className="mt-1 text-muted">Use hotel or café Wi-Fi to reach us, and include your order number.</p></section></div></div></Page>;
}
