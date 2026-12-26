'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Card, Input } from '@/components/kit';
import { Page, Title } from '@/components/chrome';
import { DEMO_ID, useStore } from '@/lib/store';
export default function Track() {
  const { order } = useStore();
  const router = useRouter();
  const [id, setId] = useState(''); const [email, setEmail] = useState(''); const [err, setErr] = useState('');
  return <Page narrow><Title sub="Use the order number and email from your confirmation.">Find my order</Title><Card className="border-0!"><form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); const o = order(id.trim().toUpperCase()); if (o && o.email.toLowerCase() === email.trim().toLowerCase()) router.push(`/orders/${o.id}`); else setErr('Those details don’t match an order. Check both and try again.'); }}><Input label="Order number" value={id} onChange={(e) => setId(e.target.value)} placeholder="SR-12345" /><Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={err} /><Button type="submit" size="lg">Find order</Button></form></Card><p className="mt-5 text-lg">Have an account? <Link className="font-semibold text-rhododendron underline underline-offset-4" href="/sign-in">Sign in</Link> to see all your eSIMs, or <Link className="font-semibold text-rhododendron underline underline-offset-4" href="/sign-in?new=1">sign up</Link>.</p><p className="mt-5 text-stone">On the live site we’ll also email you a code before showing the QR. To look around now, open the <Link className="font-semibold text-rhododendron underline underline-offset-4" href={`/orders/${DEMO_ID}`}>sample order</Link>.</p></Page>;
}
