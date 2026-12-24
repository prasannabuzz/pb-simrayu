'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Copy, Share2 } from 'lucide-react';
import { Page } from '@/components/chrome';
import { Badge, Button, ButtonLink, Card, Empty, Notice, textLink, useToast } from '@/components/kit';
import { api, messageOf, type Friends } from '@/lib/api';
import { useStore } from '@/lib/store';

const until = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const states = { ready: { label: 'Ready to use', tone: 'good' }, used: { label: 'Used', tone: 'neutral' }, ended: { label: 'Ended', tone: 'neutral' } } as const;
function useCopy() {
  const toast = useToast();
  return (text: string, done: string) => navigator.clipboard.writeText(text).then(() => toast(done), () => toast('Your browser blocked copying. Select the text and copy it.'));
}
function Share({ f }: { f: Friends & { code: string } }) {
  const copy = useCopy(), [canShare, setCanShare] = useState(false), link = `${location.origin}/friend/${f.code}`;
  useEffect(() => setCanShare(!!navigator.share), []);
  return <><p className="font-semibold text-pine">Your link</p><p className="mt-1.5 rounded-[14px] bg-mist px-4 py-3 text-lg break-all select-all">{link}</p>
    <div className="mt-4 flex flex-wrap gap-2.5"><Button onClick={() => copy(link, 'Link copied')}><Copy aria-hidden size={18} />Copy link</Button>{canShare && <Button variant="secondary" onClick={() => navigator.share({ title: 'SIMrayu', text: `${f.friendPercent}% off your first travel eSIM from SIMrayu`, url: link }).catch(() => {})}><Share2 aria-hidden size={18} />Share</Button>}</div>
    <p className="mt-4 text-muted">Or tell them the code: <strong className="font-semibold tracking-wider text-ink">{f.code}</strong></p></>;
}
export function Invite() {
  const { customer, ready } = useStore(), copy = useCopy(), [f, setF] = useState<Friends | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), email = customer?.email;
  const load = useCallback(() => { setErr(''); api<Friends>('/referrals/mine').then(setF, (e) => setErr(messageOf(e))); }, []);
  useEffect(() => { if (email) load(); }, [email, load]);
  const start = async () => { setBusy(true); setErr(''); try { setF(await api<Friends>('/referrals/mine', { method: 'POST' })); } catch (e) { setErr(messageOf(e)); } setBusy(false); };
  if (ready && !customer) return <Page narrow><Empty page title="Sign in to invite friends" action={<div className="flex flex-wrap gap-2"><ButtonLink href="/sign-in">Sign in</ButtonLink><ButtonLink href="/sign-in?new=1" variant="secondary">Sign up</ButtonLink></div>}>Your link belongs to your account.</Empty></Page>;
  if (!f) return <Page narrow>{err ? <Notice tone="bad" title={err}><Button size="sm" variant="secondary" className="mt-2" onClick={load}>Try again</Button></Notice> : <p role="status" className="text-muted">Loading</p>}</Page>;
  return <Page narrow>
    <Link href="/account" className={textLink}>Back to my eSIMs</Link>
    <h1 className="mt-3 text-4xl leading-tight sm:text-5xl">Invite friends</h1>
    {f.on ? <><p className="mt-3 text-lg text-muted">They get {f.friendPercent}% off their first eSIM. You get {f.rewardPercent}% off your next one.</p>
      <Card className="mt-6">{f.code ? <Share f={{ ...f, code: f.code }} /> : <><p>Make your link once, then share it as often as you like.</p><Button className="mt-4" size="lg" disabled={busy} onClick={start}>{busy ? 'One moment' : 'Get my link'}</Button></>}{err && <Notice tone="bad" className="mt-4">{err}</Notice>}</Card>
      {f.friends > 0 && <p className="mt-5 text-lg font-semibold text-pine">{f.friends === 1 ? '1 friend has' : `${f.friends} friends have`} bought with your code.</p>}
      <h2 className="mt-9 text-2xl">How it works</h2><ul className="mt-3 list-disc space-y-1.5 pl-5"><li>Your friend’s code works once, on their first order.</li><li>{f.holdDays ? `We email your discount ${f.holdDays} days after they pay, once their eSIM is delivered and the order wasn’t refunded.` : 'We email your discount when their eSIM is delivered.'}</li><li>You can earn up to {f.maxPerYear} discounts in a year.</li><li>Discounts can be smaller on plans that are already near their lowest price.</li><li>We never tell you who used your code or what they bought.</li></ul></>
      : <Notice className="mt-6" title="Friend codes aren’t available right now">Discounts you already earned still work.</Notice>}
    {f.rewards.length > 0 && <><h2 className="mt-9 text-2xl">Your discounts</h2><p className="mt-1 text-muted">Enter the code at checkout with your account’s email address. Each works once.</p><ul className="mt-4 grid gap-3">{f.rewards.map((r) => <li key={r.code} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[16px] bg-white px-5 py-4 shadow-soft"><span className="min-w-0 flex-1 max-sm:basis-full"><strong className="block text-lg text-pine">{r.percent}% off</strong><span className="tracking-wider">{r.code}</span><span className="block text-[15px] text-muted">Until {until(r.endsAt)}</span></span><Badge tone={states[r.state].tone}>{states[r.state].label}</Badge>{r.state === 'ready' && <Button size="sm" variant="secondary" onClick={() => copy(r.code, 'Code copied')}>Copy code</Button>}</li>)}</ul></>}
  </Page>;
}
