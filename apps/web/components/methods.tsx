'use client';
import { BANK, type Method } from '@/lib/api';
import { Button } from './kit';

const known: Record<string, [string, string]> = {
  mock: ['Test payment', 'For trying the website. No money moves.'],
  khalti: ['Khalti', 'Wallet or mobile banking. Charged in NPR.'], esewa: ['eSewa', 'Wallet. Charged in NPR.'], stripe: ['Card', 'Visa or Mastercard. Charged in NPR.'],
  [BANK]: ['Bank transfer', 'A person checks each transfer, so delivery is not instant.'],
};
export const methodLabel = (m: Pick<Method, 'code' | 'name'>) => known[m.code]?.[0] ?? m.name;
/** The ways to pay that the API says are working right now. */
export function Methods({ from, value, onChange }: { from: { methods: Method[] | null; failed: string; load: () => void }; value: string; onChange: (code: string) => void }) {
  if (from.failed) return <div role="alert"><p className="font-semibold text-danger">{from.failed}</p><Button variant="secondary" size="sm" className="mt-3" onClick={from.load}>Try again</Button></div>;
  if (!from.methods) return <p role="status" className="text-muted">Loading ways to pay</p>;
  if (!from.methods.length) return <p role="alert" className="font-semibold text-danger">No way to pay is working right now. Please try again later.</p>;
  return <fieldset className="grid gap-3"><legend className="sr-only">Payment method</legend>{from.methods.map((m) => <label key={m.code} className="flex cursor-pointer items-center gap-4 rounded-[14px] px-4 py-3.5 shadow-[0_0_0_1px_rgb(0_53_34/0.2)] hover:bg-mist has-checked:bg-mint has-checked:shadow-[0_0_0_2.5px_var(--color-pine)] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-emerald"><input type="radio" name="method" className="size-5 shrink-0 accent-pine" checked={value === m.code} onChange={() => onChange(m.code)} /><span><span className="block text-lg font-semibold text-pine">{methodLabel(m)}</span><span className={value === m.code ? 'text-pine' : 'text-muted'}>{known[m.code]?.[1]}</span></span></label>)}</fieldset>;
}
export const payLabel = (m?: Method) => (!m ? 'Pay' : m.code === BANK ? 'Get bank details' : m.code === 'mock' ? 'Pay with a test payment' : m.code === 'stripe' ? 'Pay by card' : `Pay with ${methodLabel(m)}`);
