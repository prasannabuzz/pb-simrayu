'use client';
import Link from 'next/link';
import { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { Page, Title } from '@/components/chrome';
import { ResultIcon } from '@/components/field';
import { Button, Card, Input, textLink } from '@/components/kit';
import { api, ApiError, messageOf } from '@/lib/api';
export default function Track() {
  const [id, setId] = useState(''), [email, setEmail] = useState(''), [errs, setErrs] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setErrs({});
    if (!id.trim()) { setErrs({ number: 'Enter your order number' }); return; }
    setBusy(true);
    try { await api('/orders/lookup', { body: { number: id.trim(), email } }); setSent(true); }
    catch (x) { setErrs(x instanceof ApiError && Object.keys(x.fields).length ? x.fields : { email: messageOf(x) }); }
    setBusy(false);
  };
  if (sent) return <Page narrow><Card><ResultIcon><MailCheck size={28} /></ResultIcon><h1 className="text-4xl leading-tight">Check your email</h1><p role="status" className="mt-2 text-lg text-muted">If those details match an order, we’ve sent a link to <strong className="font-semibold break-words text-ink">{email.trim()}</strong>. Open it to follow your order.</p><Button variant="secondary" className="mt-6" onClick={() => setSent(false)}>Check the details again</Button></Card></Page>;
  return <Page narrow><Title sub="Enter your order number and email. We’ll send you a link that opens it.">Find my order</Title><Card className="border-0!"><form noValidate className="space-y-4" onSubmit={send}><Input label="Order number" value={id} error={errs.number} onChange={(e) => setId(e.target.value)} placeholder="SR-ABCD2345" autoCapitalize="characters" spellCheck={false} /><Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} /><Button type="submit" size="lg" disabled={busy}>Email me a link</Button></form></Card><p className="mt-5 text-lg">Have an account? <Link className={textLink} href="/sign-in">Sign in</Link> to see all your eSIMs, or <Link className={textLink} href="/sign-in?new=1">sign up</Link>.</p></Page>;
}
