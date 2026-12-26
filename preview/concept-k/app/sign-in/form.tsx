'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Lock, Mail, MailCheck, User } from 'lucide-react';
import { Button, ButtonLink, Card, Segmented, textLink } from '@/components/kit';
import { Aside, Field, LengthBars, MIN, ResultIcon } from '@/components/field';
import { Page } from '@/components/chrome';
import { useStore } from '@/lib/store';
type Mode = 'in' | 'new' | 'reset';
type Key = 'name' | 'email' | 'password';
const copy: Record<Mode, { title: string; sub: string; button: string }> = {
  in: { title: 'Welcome back', sub: 'Sign in to see your eSIMs and orders.', button: 'Sign in' },
  new: { title: 'Create your account', sub: 'An account keeps all your eSIMs in one place.', button: 'Create account' },
  reset: { title: 'Forgot your password?', sub: 'Enter your email. We’ll send you a link to set a new one.', button: 'Send reset link' },
};
const isEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim());
const quiet = 'inline-flex min-h-11 items-center gap-2 font-semibold text-rhododendron underline-offset-4 hover:underline';

export function SignIn({ start }: { start: Mode }) {
  const { setSignedIn } = useStore(), router = useRouter();
  const [mode, setMode] = useState<Mode>(start), [sent, setSent] = useState(false);
  const [v, setV] = useState({ name: '', email: '', password: '' }), [errs, setErrs] = useState<Partial<Record<Key, string>>>({});
  const inputs = useRef<Partial<Record<Key, HTMLInputElement | null>>>({}), heading = useRef<HTMLHeadingElement>(null), moved = useRef(false);
  // A new view replaces the button that was just pressed, so move to its heading. Not on the first load.
  useEffect(() => { if (moved.current) heading.current?.focus(); moved.current = false; }, [mode, sent]);
  const show = (m: Mode, focus = true) => { moved.current = focus; setMode(m); setSent(false); setErrs({}); setV((x) => ({ ...x, password: '' })); };
  const field = (k: Key) => ({ value: v[k], error: errs[k], ref: (e: HTMLInputElement | null) => { inputs.current[k] = e; }, onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setV({ ...v, [k]: e.target.value }); setErrs({ ...errs, [k]: undefined }); } });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Partial<Record<Key, string>> = {};
    if (mode === 'new' && !v.name.trim()) bad.name = 'Enter your name';
    if (!isEmail(v.email)) bad.email = 'Enter an email address like name@example.com';
    if (mode === 'in' && !v.password) bad.password = 'Enter your password';
    if (mode === 'new' && v.password.length < MIN) bad.password = `Use at least ${MIN} characters`;
    setErrs(bad);
    const first = (['name', 'email', 'password'] as const).find((k) => bad[k]);
    if (first) { inputs.current[first]?.focus(); return; }
    if (mode === 'in') { setSignedIn(true); router.push('/account'); } else { moved.current = true; setV({ ...v, password: '' }); setSent(true); }
  };
  const c = copy[mode], h1 = 'text-4xl leading-tight outline-none';

  return (
    <Page narrow className="max-w-[560px]!">
      {sent ? (
        <Card>
          <ResultIcon><MailCheck size={28} /></ResultIcon>
          <h1 ref={heading} tabIndex={-1} className={h1}>Check your email</h1>
          <p className="mt-2 text-lg text-stone">{mode === 'new' ? 'The live site will send a link to confirm ' : 'If there is an account for this address, the live site will send a reset link to '}<strong className="font-semibold break-words text-ink">{v.email.trim()}</strong>.</p>
          <Aside>This is a prototype, so no email was sent.</Aside>
          <Button size="lg" className="mt-6 w-full" onClick={() => show('in')}>Back to sign in</Button>
          <div className="mt-2 text-center"><button type="button" className={quiet} onClick={() => { moved.current = true; setSent(false); }}>Use a different email</button></div>
          {mode === 'reset' && <div className="mt-5 border-l-4 border-rose pl-4"><p className="mb-2 text-sm text-stone">Prototype control</p><div className="flex flex-wrap gap-2"><ButtonLink href="/reset-password" size="sm" variant="secondary">Open the link in the email</ButtonLink><ButtonLink href="/reset-password?expired=1" size="sm" variant="secondary">Open an expired link</ButtonLink></div></div>}
        </Card>
      ) : (
        <>
          {mode === 'reset' ? <button type="button" className={`${quiet} mb-3`} onClick={() => show('in')}><ArrowLeft aria-hidden size={19} />Back to sign in</button> : null}
          <h1 ref={heading} tabIndex={-1} className={h1}>{c.title}</h1>
          <p className="mt-2 text-lg text-stone">{c.sub}</p>
          <Card className="mt-6">
            {mode !== 'reset' && <div className="mb-7"><Segmented label="Sign in or sign up" value={mode} onChange={(m) => show(m, false)} options={[{ value: 'in', label: 'Sign in' }, { value: 'new', label: 'Sign up' }]} /></div>}
            <form noValidate method="post" className="space-y-5" onSubmit={submit}>
              {mode === 'new' && <Field label="Full name" icon={<User />} autoComplete="name" good={v.name.trim().length > 1} {...field('name')} />}
              <Field label="Email" icon={<Mail />} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@example.com" good={isEmail(v.email)} {...field('email')} />
              {/* The live site should use current-password on Sign in. Here it would invite browsers to fill in a real one. */}
              {mode !== 'reset' && <div><Field key={mode} label="Password" icon={<Lock />} type="password" autoComplete="new-password" hint={mode === 'new' ? <LengthBars length={v.password.length} /> : undefined} {...field('password')} />{mode === 'in' && <div className="mt-1 text-right"><button type="button" className={quiet} onClick={() => show('reset')}>Forgot password?</button></div>}</div>}
              <Button type="submit" size="lg" className="w-full">{c.button}</Button>
            </form>
            {mode === 'new' && <p className="mt-4 text-center text-[15px] text-stone">By creating an account you agree to the <Link href="/policies/terms" className={textLink}>terms</Link> and <Link href="/policies/privacy" className={textLink}>privacy policy</Link>.</p>}
            {mode !== 'reset' && <Aside>This is a prototype. Make up a password: it isn’t checked, sent or saved.</Aside>}
          </Card>
          {mode !== 'reset' && <p className="mt-5 text-center text-stone">You don’t need an account to buy.</p>}
        </>
      )}
    </Page>
  );
}
