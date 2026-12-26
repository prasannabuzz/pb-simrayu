'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Card, Input, Notice, Segmented } from '@/components/kit';
import { Page } from '@/components/chrome';
import { useStore } from '@/lib/store';
type Mode = 'in' | 'new' | 'reset';
export function SignIn({ start }: { start: Mode }) {
  const { setSignedIn } = useStore();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(start);
  const [email, setEmail] = useState(''); const [err, setErr] = useState(''); const [sent, setSent] = useState(false);
  const title = { in: 'Welcome back', new: 'Sign up', reset: 'Reset your password' }[mode];
  return <Page narrow className="max-w-lg!"><h1 className="mb-6 text-4xl font-extrabold">{title}</h1><Segmented label="Account action" value={mode} onChange={(m) => { setMode(m); setSent(false); setErr(''); }} options={[{ value: 'in', label: 'Sign in' }, { value: 'new', label: 'Sign up' }, { value: 'reset', label: 'Forgot password' }]} />
    <Card className="mt-6 border-0!">{sent ? <Notice tone="good" title="Check your email">{mode === 'new' ? 'The live site sends a link to confirm your address. The prototype sends nothing.' : 'If that address has an account, a reset link is sent. The prototype sends nothing.'}</Notice> :
      <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!/^\S+@\S+\.\S+$/.test(email)) { setErr('Enter an email address like name@example.com'); return; } if (mode === 'in') { setSignedIn(true); router.push('/account'); } else setSent(true); }}><Input label="Email" type="email" autoComplete="off" value={email} error={err} onChange={(e) => setEmail(e.target.value)} />{mode !== 'reset' && <Input label="Password" type="password" autoComplete="off" disabled placeholder="Switched off in the prototype" hint="Never type a real password into a prototype." />}<Button type="submit" size="lg" className="w-full">{{ in: 'Sign in', new: 'Sign up', reset: 'Send reset link' }[mode]}</Button></form>}</Card><p className="mt-4 text-muted">{mode === 'new' ? 'An account keeps all your eSIMs in one place. ' : ''}You don’t need one to buy.</p></Page>;
}
