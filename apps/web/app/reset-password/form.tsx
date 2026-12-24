'use client';
import { useEffect, useRef, useState } from 'react';
import { CircleCheck, Clock, Lock } from 'lucide-react';
import { Button, ButtonLink, Card } from '@/components/kit';
import { Field, LengthBars, MIN, ResultIcon } from '@/components/field';
import { Page } from '@/components/chrome';
import { api, ApiError, messageOf } from '@/lib/api';

const h1 = 'text-4xl leading-tight outline-none', big = 'mt-6 w-full';
export function NewPassword() {
  // The key comes after "#" in the link, which browsers never send to a server.
  const [token, setToken] = useState<string | null>(null), [expired, setExpired] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { const t = new URLSearchParams(location.hash.slice(1)).get('token'); if (t) { setToken(t); history.replaceState(null, '', location.pathname); } else if (!location.hash) setToken((was) => { if (!was) setExpired(true); return was; }); }, []);
  const [password, setPassword] = useState(''), [err, setErr] = useState(''), [done, setDone] = useState(false);
  const input = useRef<HTMLInputElement>(null), heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (done) heading.current?.focus(); }, [done]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < MIN) { setErr(`Use at least ${MIN} characters`); input.current?.focus(); return; }
    setBusy(true);
    try { await api('/auth/reset-password', { body: { token, password } }); setPassword(''); setDone(true); }
    catch (x) { if (x instanceof ApiError && x.code === 'bad_link') { setPassword(''); setExpired(true); } else setErr(x instanceof ApiError ? (x.fields.password ?? x.message) : messageOf(x)); }
    setBusy(false);
  };
  return (
    <Page narrow className="max-w-[560px]!">
      {expired ? (
        <Card>
          <ResultIcon warn><Clock size={28} /></ResultIcon>
          <h1 className={h1}>This link no longer works</h1>
          <p className="mt-2 text-lg text-muted">Reset links stop working after a while, or once they’ve been used. Your password hasn’t changed.</p>
          <ButtonLink href="/sign-in?reset=1" size="lg" className={big}>Get a new link</ButtonLink>
          <ButtonLink href="/sign-in" variant="quiet" className="mt-2 w-full">Back to sign in</ButtonLink>
        </Card>
      ) : done ? (
        <Card>
          <ResultIcon><CircleCheck size={28} /></ResultIcon>
          <h1 ref={heading} tabIndex={-1} className={h1}>Your password is changed</h1>
          <p className="mt-2 text-lg text-muted">We signed you out everywhere, so use the new one to sign in. Your eSIMs and orders are just as you left them.</p>
          <ButtonLink href="/sign-in" size="lg" className={big}>Sign in</ButtonLink>
        </Card>
      ) : (
        <>
          <h1 className={h1}>Choose a new password</h1>
          <p className="mt-2 text-lg text-muted">Pick one you don’t use anywhere else.</p>
          <Card className="mt-6">
            <form noValidate method="post" onSubmit={submit}>
              <Field ref={input} label="New password" icon={<Lock />} type="password" autoComplete="new-password" value={password} error={err} hint={<LengthBars length={password.length} />} onChange={(e) => { setPassword(e.target.value); setErr(''); }} />
              <Button type="submit" size="lg" className={big} disabled={busy || !token}>Save new password</Button>
            </form>
          </Card>
        </>
      )}
    </Page>
  );
}
