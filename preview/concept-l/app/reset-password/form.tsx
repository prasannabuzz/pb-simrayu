'use client';
import { useEffect, useRef, useState } from 'react';
import { CircleCheck, Clock, Lock } from 'lucide-react';
import { Button, ButtonLink, Card } from '@/components/kit';
import { Aside, Field, LengthBars, MIN, ResultIcon } from '@/components/field';
import { Page } from '@/components/chrome';

const h1 = 'text-4xl leading-tight outline-none', big = 'mt-6 w-full';
export function NewPassword({ expired }: { expired: boolean }) {
  const [password, setPassword] = useState(''), [err, setErr] = useState(''), [done, setDone] = useState(false);
  const input = useRef<HTMLInputElement>(null), heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (done) heading.current?.focus(); }, [done]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < MIN) { setErr(`Use at least ${MIN} characters`); input.current?.focus(); return; }
    setPassword(''); setDone(true);
  };
  return (
    <Page narrow className="max-w-[560px]!">
      {expired ? (
        <Card>
          <ResultIcon warn><Clock size={28} /></ResultIcon>
          <h1 className={h1}>This link no longer works</h1>
          <p className="mt-2 text-lg text-slate">Reset links stop working after a while, or once they’ve been used. Your password hasn’t changed.</p>
          <ButtonLink href="/sign-in?reset=1" size="lg" className={big}>Get a new link</ButtonLink>
          <ButtonLink href="/sign-in" variant="quiet" className="mt-2 w-full">Back to sign in</ButtonLink>
        </Card>
      ) : done ? (
        <Card>
          <ResultIcon><CircleCheck size={28} /></ResultIcon>
          <h1 ref={heading} tabIndex={-1} className={h1}>Your password is changed</h1>
          <p className="mt-2 text-lg text-slate">Use the new one next time you sign in. Your eSIMs and orders are just as you left them.</p>
          <Aside>This is a prototype, so no password was changed.</Aside>
          <ButtonLink href="/sign-in" size="lg" className={big}>Sign in</ButtonLink>
        </Card>
      ) : (
        <>
          <h1 className={h1}>Choose a new password</h1>
          <p className="mt-2 text-lg text-slate">Pick one you don’t use anywhere else.</p>
          <Card className="mt-6">
            <form noValidate method="post" onSubmit={submit}>
              <Field ref={input} label="New password" icon={<Lock />} type="password" autoComplete="new-password" value={password} error={err} hint={<LengthBars length={password.length} />} onChange={(e) => { setPassword(e.target.value); setErr(''); }} />
              <Button type="submit" size="lg" className={big}>Save new password</Button>
            </form>
            <Aside>This is a prototype. Make up a password: it isn’t checked, sent or saved.</Aside>
          </Card>
        </>
      )}
    </Page>
  );
}
