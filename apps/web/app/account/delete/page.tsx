'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Page, Title } from '@/components/chrome';
import { Button, ButtonLink, Card, Input, textLink } from '@/components/kit';
import { api, ApiError, messageOf } from '@/lib/api';
import { useStore } from '@/lib/store';

const facts: [string, string][] = [
  ['What we delete', 'Your name, email address, phone number, sign-in, friend code, unused discounts and support messages.'],
  ['What we keep', 'Order numbers, plans, dates and amounts, because tax records need them. They no longer say whose they were.'],
  ['Your eSIMs', 'One you already installed keeps working. After this you can’t open a QR code, see the data left or add data, so install anything you still need first.'],
];
/** Also the page the app stores link to, so it explains everything to someone who isn't signed in. */
export default function DeleteAccount() {
  const { customer, ready, forget } = useStore(), [password, setPassword] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [gone, setGone] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) { setErr('Enter your password'); return; }
    setBusy(true); setErr('');
    try { await api('/auth/me', { method: 'DELETE', body: { password } }); setGone(true); forget(); }
    catch (x) { setErr(x instanceof ApiError ? (x.fields.password ?? x.message) : messageOf(x)); }
    setPassword(''); setBusy(false);
  };
  if (gone) return <Page narrow><Card><h1 className="text-4xl leading-tight">Your account is deleted</h1><p role="status" className="mt-2 text-lg text-muted">We’ve sent one last email to confirm it. You can still buy an eSIM without an account.</p><ButtonLink href="/" className="mt-6">Go to the homepage</ButtonLink></Card></Page>;
  return <Page narrow><Title sub="This can’t be undone.">Delete your account</Title>
    <Card className="border-0!"><dl className="space-y-5">{facts.map(([t, d]) => <div key={t}><dt className="font-display text-xl font-bold text-pine">{t}</dt><dd className="mt-1 text-[17px]">{d}</dd></div>)}</dl>
      {!ready ? <p role="status" className="mt-7 text-muted">Loading your account</p> : customer
        ? <form noValidate className="mt-7 space-y-4 border-t border-mint pt-6" onSubmit={go}><p className="break-words">Signed in as <strong className="font-semibold">{customer.email}</strong></p><Input label="Your password" type="password" autoComplete="current-password" value={password} error={err} onChange={(e) => setPassword(e.target.value)} /><div className="flex flex-wrap gap-2"><Button type="submit" variant="danger" disabled={busy}>Delete my account</Button><ButtonLink href="/account" variant="secondary">Keep it</ButtonLink></div></form>
        : <div className="mt-7 border-t border-mint pt-6"><p className="mb-4">Sign in first, so we know it’s you.</p><ButtonLink href="/sign-in">Sign in</ButtonLink></div>}</Card>
    <p className="mt-5 text-lg">Can’t sign in, or bought without an account? <Link className={textLink} href="/contact">Contact us</Link> and we’ll help.</p></Page>;
}
