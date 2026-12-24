'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, Mail, MailCheck, User } from 'lucide-react';
import { Button, Card, Check, Notice, Segmented, textLink } from '@/components/kit';
import { Field, LengthBars, MIN, ResultIcon } from '@/components/field';
import { Page } from '@/components/chrome';
import { api, ApiError, messageOf, type Session } from '@/lib/api';
import { useStore } from '@/lib/store';
type Mode = 'in' | 'new' | 'reset';
type Key = 'name' | 'email' | 'password';
const copy: Record<Mode, { title: string; sub: string; button: string }> = {
  in: { title: 'Welcome back', sub: 'Sign in to see your eSIMs and orders.', button: 'Sign in' },
  new: { title: 'Create your account', sub: 'An account keeps all your eSIMs in one place.', button: 'Create account' },
  reset: { title: 'Forgot your password?', sub: 'Enter your email. We’ll send you a link to set a new one.', button: 'Send reset link' },
};
const isEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim());
const quiet = 'inline-flex min-h-11 items-center gap-2 font-semibold text-forest underline-offset-4 hover:underline';

/** The account is made only once the emailed code is entered. */
function Confirm({ signUpId, email }: { signUpId: string; email: string }) {
  const { signIn } = useStore(), router = useRouter(), [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) { setErr('Enter the 6 digits from the email'); return; }
    setBusy(true);
    try { signIn(await api<Session>('/auth/verify-email', { body: { signUpId, email, code: code.trim() } })); router.push('/account'); }
    catch (x) { setErr(messageOf(x)); setBusy(false); }
  };
  return <form noValidate className="mt-6 space-y-5" onSubmit={submit}><Field label="6-digit code" icon={<KeyRound />} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} error={err} hint={<span className="text-muted">It works for 15 minutes. Check your spam folder too.</span>} onChange={(e) => { setCode(e.target.value); setErr(''); }} /><Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'One moment' : 'Confirm and sign in'}</Button></form>;
}
export function SignIn({ start }: { start: Mode }) {
  const { signIn } = useStore(), router = useRouter(), [busy, setBusy] = useState(false), [failed, setFailed] = useState(''), [signUpId, setSignUpId] = useState('');
  const [mode, setMode] = useState<Mode>(start), [sent, setSent] = useState(false);
  const [v, setV] = useState({ name: '', email: '', password: '' }), [offers, setOffers] = useState(false), [errs, setErrs] = useState<Partial<Record<Key, string>>>({});
  const inputs = useRef<Partial<Record<Key, HTMLInputElement | null>>>({}), heading = useRef<HTMLHeadingElement>(null), moved = useRef(false);
  // A new view replaces the button that was just pressed, so move to its heading. Not on the first load.
  useEffect(() => { if (moved.current) heading.current?.focus(); moved.current = false; }, [mode, sent]);
  const show = (m: Mode, focus = true) => { moved.current = focus; setMode(m); setSent(false); setErrs({}); setFailed(''); setV((x) => ({ ...x, password: '' })); };
  const field = (k: Key) => ({ value: v[k], error: errs[k], ref: (e: HTMLInputElement | null) => { inputs.current[k] = e; }, onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setV({ ...v, [k]: e.target.value }); setErrs({ ...errs, [k]: undefined }); } });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Partial<Record<Key, string>> = {};
    if (mode === 'new' && !v.name.trim()) bad.name = 'Enter your name';
    if (!isEmail(v.email)) bad.email = 'Enter an email address like name@example.com';
    if (mode === 'in' && !v.password) bad.password = 'Enter your password';
    if (mode === 'new' && v.password.length < MIN) bad.password = `Use at least ${MIN} characters`;
    setErrs(bad); setFailed('');
    const first = (['name', 'email', 'password'] as const).find((k) => bad[k]);
    if (first) { inputs.current[first]?.focus(); return; }
    setBusy(true);
    try {
      if (mode === 'in') { signIn(await api<Session>('/auth/login', { body: { email: v.email, password: v.password } })); router.push('/account'); return; }
      if (mode === 'new') setSignUpId((await api<{ signUpId: string }>('/auth/register', { body: { ...v, marketing: offers } })).signUpId);
      else await api('/auth/forgot-password', { body: { email: v.email } });
      moved.current = true; setV({ ...v, password: '' }); setSent(true);
    } catch (x) { if (x instanceof ApiError && Object.keys(x.fields).length) setErrs(x.fields); else setFailed(messageOf(x)); }
    setBusy(false);
  };
  const c = copy[mode], h1 = 'text-4xl leading-tight outline-none';

  return (
    <Page narrow className="max-w-[560px]!">
      {sent ? (
        <Card>
          <ResultIcon><MailCheck size={28} /></ResultIcon>
          <h1 ref={heading} tabIndex={-1} className={h1}>Check your email</h1>
          <p className="mt-2 text-lg text-muted">{mode === 'new' ? 'We sent a 6-digit code to ' : 'If there is an account for this address, we’ve sent a reset link to '}<strong className="font-semibold break-words text-ink">{v.email.trim()}</strong>.</p>
          {mode === 'new' && <Confirm signUpId={signUpId} email={v.email} />}
          <Button size="lg" variant={mode === 'new' ? 'secondary' : 'primary'} className="mt-6 w-full" onClick={() => show('in')}>Back to sign in</Button>
          <div className="mt-2 text-center"><button type="button" className={quiet} onClick={() => { moved.current = true; setSent(false); }}>Use a different email</button></div>
        </Card>
      ) : (
        <>
          {mode === 'reset' ? <button type="button" className={`${quiet} mb-3`} onClick={() => show('in')}><ArrowLeft aria-hidden size={19} />Back to sign in</button> : null}
          <h1 ref={heading} tabIndex={-1} className={h1}>{c.title}</h1>
          <p className="mt-2 text-lg text-muted">{c.sub}</p>
          <Card className="mt-6">
            {mode !== 'reset' && <div className="mb-7"><Segmented label="Sign in or sign up" value={mode} onChange={(m) => show(m, false)} options={[{ value: 'in', label: 'Sign in' }, { value: 'new', label: 'Sign up' }]} /></div>}
            <form noValidate method="post" className="space-y-5" onSubmit={submit}>
              {mode === 'new' && <Field label="Full name" icon={<User />} autoComplete="name" good={v.name.trim().length > 1} {...field('name')} />}
              <Field label="Email" icon={<Mail />} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@example.com" good={isEmail(v.email)} {...field('email')} />
              {mode !== 'reset' && <div><Field key={mode} label="Password" icon={<Lock />} type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} hint={mode === 'new' ? <LengthBars length={v.password.length} /> : undefined} {...field('password')} />{mode === 'in' && <div className="mt-1 text-right"><button type="button" className={quiet} onClick={() => show('reset')}>Forgot password?</button></div>}</div>}
              {mode === 'new' && <Check label="Email me offers and travel tips. I can stop any time." checked={offers} onChange={(e) => setOffers(e.target.checked)} />}
              {failed && <Notice tone="bad">{failed}</Notice>}
              <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'One moment' : c.button}</Button>
            </form>
            {mode === 'new' && <p className="mt-4 text-center text-[15px] text-muted">By creating an account you agree to the <Link href="/policies/terms" className={textLink}>terms</Link> and <Link href="/policies/privacy" className={textLink}>privacy policy</Link>.</p>}
          </Card>
          {mode !== 'reset' && <p className="mt-5 text-center text-muted">You don’t need an account to buy.</p>}
        </>
      )}
    </Page>
  );
}
