'use client';
import { useState } from 'react';
import { Button, Card, Input, Notice, Textarea } from '@/components/kit';
import { Select } from '@/components/dropdown';
import { Page, Title } from '@/components/chrome';
const topics = ['My eSIM isn’t working', 'A payment', 'A refund or cancellation', 'Choosing a plan', 'Something else'].map((x) => ({ value: x, label: x }));
export function ContactForm({ order }: { order: string }) {
  const [about, setAbout] = useState(topics[0].value);
  const [sent, setSent] = useState(false); const [email, setEmail] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState<Record<string, string>>({});
  return <Page><Title sub="Tell us what’s happening and we’ll help you fix it.">Contact us</Title><div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]"><Card className="border-0!">{sent ? <Notice tone="warn" title="Nothing was sent">This form is not connected yet. It will open a support ticket before launch.</Notice> : <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); const er: Record<string, string> = {}; if (!/^\S+@\S+\.\S+$/.test(email)) er.email = 'Enter an email address like name@example.com'; if (msg.trim().length < 10) er.msg = 'Add a little more detail'; setErr(er); if (!Object.keys(er).length) setSent(true); }}><Select label="What’s it about?" value={about} options={topics} onChange={setAbout} /><Input label="Email" type="email" value={email} error={err.email} onChange={(e) => setEmail(e.target.value)} /><Input label="Order number (if you have one)" defaultValue={order} /><Textarea label="What happened?" value={msg} error={err.msg} onChange={(e) => setMsg(e.target.value)} /><Button type="submit" size="lg">Send message</Button></form>}</Card>
    <div className="space-y-6"><section><h2 className="text-2xl">WhatsApp</h2><p className="mt-1 text-muted">The number appears here once the business account is approved.</p></section><section><h2 className="text-2xl">Email and phone</h2><p className="mt-1 text-muted">To be confirmed before launch, along with support hours.</p></section><section><h2 className="text-2xl">Already travelling?</h2><p className="mt-1 text-muted">Use hotel or café Wi-Fi to reach us, and include your order number.</p></section></div></div></Page>;
}
