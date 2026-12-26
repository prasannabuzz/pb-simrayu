'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Card, Input, Notice, Segmented } from '@simrayu/ui';
import { Page } from '@/components/chrome';
import { useStore } from '@/lib/store';
type Mode = 'in' | 'new' | 'reset';
export default function SignIn() {
  const { setSignedIn } = useStore();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState(''); const [err, setErr] = useState(''); const [sent, setSent] = useState(false);
  const title = { in: 'Welcome back', new: 'Create an account', reset: 'Reset your password' }[mode];
  return <Page narrow className="max-w-lg!"><h1 className="mb-6 text-4xl font-extrabold">{title}</h1><Segmented label="Account action" value={mode} onChange={(m) => { setMode(m); setSent(false); setErr(''); }} options={[{ value: 'in', label: 'Sign in' }, { value: 'new', label: 'Create' }, { value: 'reset', label: 'Reset' }]} />
    <Card className="mt-5 p-6">{sent ? <Notice tone="good" title="Check your email">{mode === 'new' ? 'The live site sends a link to confirm your address. The prototype sends nothing.' : 'If that address has an account, a reset link is sent. The prototype sends nothing.'}</Notice> :
      <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!/^\S+@\S+\.\S+$/.test(email)) { setErr('Enter an email address like name@example.com'); return; } if (mode === 'in') { setSignedIn(true); router.push('/account'); } else setSent(true); }}><Input label="Email" type="email" autoComplete="off" value={email} error={err} onChange={(e) => setEmail(e.target.value)} />{mode !== 'reset' && <Input label="Password" type="password" autoComplete="off" disabled placeholder="Switched off in the prototype" hint="Never type a real password into a prototype." />}<Button type="submit" size="lg" className="w-full">{{ in: 'Sign in', new: 'Create account', reset: 'Send reset link' }[mode]}</Button></form>}</Card><p className="mt-4 text-muted">You don’t need an account to buy.</p></Page>;
}
