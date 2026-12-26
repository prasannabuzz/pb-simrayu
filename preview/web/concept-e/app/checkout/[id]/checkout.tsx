'use client';
import Link from 'next/link';
import { useState } from 'react';
import { fields, problem, useCheckout, type Field } from '@simrayu/storefront/checkout';
import { planTitle } from '@simrayu/mock-data';
import { Big, Chat, Me, Us, chip, go } from '@/components/chat';
import { DeviceCheck } from '@/components/device';
import { Rows, textLink } from '@/components/kit';
import { PlaceList, Shell } from '@/components/shell';
import { useStore } from '@/lib/store';

const ask: Record<Field, string> = { name: 'What name should be on the order?', email: 'Which email should we send the eSIM to?', phone: 'And a phone number, in case something goes wrong?' };
const kind = { name: ['text', 'name'], email: ['email', 'email'], phone: ['tel', 'tel'] } as const;
const order: Field[] = ['name', 'email', 'phone'];

/** Checkout as a conversation: one question at a time, and every answer can be changed. */
export function Checkout({ id, topUpFor }: { id: string; topUpFor?: string }) {
  const c = useCheckout(id, topUpFor), { p, d, parent } = c, { signedIn } = useStore();
  const [given, setGiven] = useState<Field[]>([]), [draft, setDraft] = useState(''), [bad, setBad] = useState(''), [unsure, setUnsure] = useState(false), [codeOpen, setCodeOpen] = useState(false), [code, setCode] = useState('');
  const now: 'phone-ok' | Field | 'terms' | 'pay' = !c.okPhone ? 'phone-ok' : (!parent && order.find((k) => !given.includes(k))) || (!c.okTerms ? 'terms' : 'pay');
  const redo = (k: Field) => { setGiven(given.filter((x) => x !== k)); setDraft(c.form[k]); setBad(''); };
  if (c.missingParent) return <Shell side={<PlaceList />}><Chat step="lost" reply={<Link href="/track" className={go}>Find my order</Link>}><Us><Big>We can’t find the eSIM to top up</Big><p className="mt-2">Open your order first, then choose “Add data”.</p></Us></Chat></Shell>;
  const field = now === 'name' || now === 'email' || now === 'phone' ? now : null;
  const reply = now === 'phone-ok' ? <div className="flex flex-wrap gap-2"><button type="button" className={go} onClick={() => { c.setOkPhone(true); setUnsure(false); }}>Yes, it does</button>{!unsure && <button type="button" className={chip} onClick={() => setUnsure(true)}>I’m not sure</button>}</div>
    : field ? <form noValidate onSubmit={(e) => { e.preventDefault(); const m = problem(field, draft); setBad(m); if (m) return; c.setForm({ ...c.form, [field]: draft.trim() }); const next = [...given, field]; setGiven(next); const k = order.find((x) => !next.includes(x)); setDraft(k ? c.form[k] : ''); }}>
        <div className="flex gap-2"><input key={field} type={kind[field][0]} autoComplete={kind[field][1]} aria-label={fields[field]} aria-invalid={!!bad || undefined} aria-describedby={bad ? 'bad' : undefined} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={fields[field]} className="min-h-12 min-w-0 flex-1 rounded-full bg-white px-5 text-lg text-ink placeholder:text-muted" /><button type="submit" className={go}>Send</button></div>{bad && <p id="bad" role="alert" className="mt-2 px-2 font-semibold text-white">{bad}</p>}</form>
    : now === 'terms' ? <button type="button" className={go} onClick={() => c.setOkTerms(true)}>I agree</button>
    : <div className="grid gap-2 sm:grid-cols-3">{(['Khalti', 'eSewa'] as const).map((m) => <button key={m} type="button" className={go} disabled={!!c.busy} onClick={() => c.pay(m)}>{c.busy === m ? 'One moment' : `Pay with ${m}`}</button>)}<button type="button" className={chip} disabled={!!c.busy} onClick={() => c.pay('Bank transfer')}>{c.busy === 'Bank transfer' ? 'One moment' : 'Pay by bank transfer'}</button></div>;
  const Ask = ({ on, children, sub }: { on: boolean; children: string; sub?: React.ReactNode }) => <Us>{on ? <Big>{children}</Big> : <p>{children}</p>}{sub}</Us>;
  return (
    <Shell side={<div className="p-5 text-white"><h2 className="text-3xl text-white!">Your order</h2><div className="mt-5 rounded-card bg-white p-5 text-ink"><p className="font-display text-2xl font-extrabold text-pine">{d.name}</p><Rows className="mt-2" items={[['Data', `${planTitle(p)}${p.voiceMin ? ' + calls' : ''}`], ['Lasts', `${p.days} days`], ['Total', c.total]]} /></div><p className="mt-4 text-sm text-mint">Supplied by {p.supplier}.</p></div>}>
      <Chat step={`${now}${unsure}`} reply={reply}>
        <Me change={`/plans/${p.id}`}>{parent ? 'Add' : 'I’ll take'} {p.name}, {p.days} days</Me>
        {parent && <Us><p><strong>Topping up order {parent.id}.</strong> The new data goes to the eSIM already on your phone.</p></Us>}
        {!parent && <><Ask on={now === 'phone-ok' && !unsure}>Does your phone take an eSIM, and is it free of a carrier lock?</Ask>
          {unsure && <><Me>I’m not sure</Me><Us wide><Big>Let’s check your phone</Big><div className="mt-4"><DeviceCheck /></div><p className="mt-4">Does it support eSIM? Then tap “Yes, it does” to go on.</p></Us></>}
          {c.okPhone && <Me change={() => c.setOkPhone(false)}>Yes, it does</Me>}</>}
        {!parent && c.okPhone && order.map((k, i) => (given.includes(k) || now === k) && <Asked key={k}><Ask on={now === k} sub={i === 0 && now === k && !signedIn ? <p className="mt-2 text-muted">No account needed. <Link href="/sign-in" className={textLink}>Sign in</Link> if you have one.</p> : k === 'email' && now === k ? <p className="mt-2 text-muted">Check it twice. Your eSIM goes there.</p> : null}>{ask[k]}</Ask>{given.includes(k) && <Me change={() => redo(k)}>{c.form[k]}</Me>}</Asked>)}
        {(now === 'terms' || now === 'pay') && <Us>{now === 'terms' ? <Big>Do you agree to our terms?</Big> : <p>Do you agree to our terms?</p>}<p className="mt-1">Please read the <Link href="/policies/terms" target="_blank" className={textLink}>terms (new tab)</Link> and the <Link href="/policies/refunds" target="_blank" className={textLink}>refund policy (new tab)</Link>.</p></Us>}
        {now === 'pay' && <><Me change={() => c.setOkTerms(false)}>I agree</Me><Us wide><Big>You will be charged {c.total}</Big><p className="mt-2">{c.priceNote}</p>
          {codeOpen ? <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); c.applyCode(code); }}><input aria-label="Discount code" placeholder="Discount code" value={code} onChange={(e) => setCode(e.target.value)} className="min-h-11 min-w-0 flex-1 rounded-full border-2 border-pine px-4" /><button type="submit" disabled={!code.trim()} className="min-h-11 rounded-full bg-pine px-5 font-semibold text-white disabled:opacity-45">Apply</button></form> : <button type="button" className={`${textLink} mt-2 min-h-9`} onClick={() => setCodeOpen(true)}>I have a discount code</button>}<p role="status" className={c.coupon ? 'text-forest' : 'text-danger'}>{c.couponMsg}</p>
          <p className="mt-3 text-sm text-muted">A person checks each bank transfer, so delivery is not instant. Visa and Mastercard are not available yet.</p></Us></>}
      </Chat>
    </Shell>
  );
}
const Asked = ({ children }: { children: React.ReactNode }) => <>{children}</>;
