'use client';
import { useEffect, useRef, useState } from 'react';
import { CircleCheck, MailX } from 'lucide-react';
import { Page } from '@/components/chrome';
import { ResultIcon } from '@/components/field';
import { Button, ButtonLink, Card, Notice } from '@/components/kit';
import { api, messageOf } from '@/lib/api';

const h1 = 'text-4xl leading-tight outline-none';
/** One press and no sign-in. It waits for the press, because mail scanners open links by themselves. */
export function StopEmails() {
  const [token, setToken] = useState<string | null>(null), [done, setDone] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => setToken(new URLSearchParams(location.hash.slice(1)).get('t') ?? ''), []);
  useEffect(() => { if (done) heading.current?.focus(); }, [done]);
  const stop = async () => { setBusy(true); setErr(''); try { await api('/auth/stop-emails', { body: { token } }); setDone(true); } catch (e) { setErr(messageOf(e)); } setBusy(false); };
  return <Page narrow className="max-w-[560px]!"><Card>
    {done ? <><ResultIcon><CircleCheck size={28} /></ResultIcon><h1 ref={heading} tabIndex={-1} className={h1}>No more offers</h1><p className="mt-2 text-lg text-muted">An offer that is already on its way may still arrive. Emails about your orders still come.</p><ButtonLink href="/" size="lg" className="mt-6 w-full">Go to SIMrayu</ButtonLink></>
      : <><ResultIcon><MailX size={28} /></ResultIcon><h1 className={h1}>Stop offers by email?</h1>{token === '' ? <><p className="mt-2 text-lg text-muted">This link is incomplete. Use the whole link from the email, or change it in your account under Profile.</p><ButtonLink href="/account" size="lg" className="mt-6 w-full">Go to my account</ButtonLink></> : <><p className="mt-2 text-lg text-muted">You’ll still get emails about your orders.</p><Button size="lg" className="mt-6 w-full" disabled={busy || !token} onClick={stop}>{busy ? 'One moment' : 'Stop offers'}</Button></>}{err && <Notice tone="bad" className="mt-4">{err}</Notice>}</>}
  </Card></Page>;
}
