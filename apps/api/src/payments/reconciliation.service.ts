import { Inject, Injectable } from '@nestjs/common';
import { badRequest } from '../common/errors.ts';
import { Db } from '../db/db.service.ts';
import { Audit } from '../identity/audit.service.ts';
import type { StaffMember } from '../identity/auth.ts';

const DAY = 86_400_000;
const nepal = (day: string) => new Date(`${day}T00:00:00+05:45`);
/** "1,500.00", "Rs. 1500" or "NPR 1,500.5" as paisa. Money going out has a minus or brackets, and gives a negative number. */
export function readAmount(text: string): number | null {
  const t = text.replace(/^(-?)\s*(?:npr|rs\.?|usd|\$)\s*/i, '$1').replaceAll(',', '').trim(), out = /^\((.*)\)$/.exec(t);
  const n = out ? `-${out[1]}` : t;
  return /^-?\d+(\.\d+)?$/.test(n) ? Math.round(Number(n) * 100) : null;
}

/** Compares what a payment company says it received with what we recorded. It only reports. People decide. */
@Injectable()
export class Reconciliation {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Audit) private readonly audit: Audit) {}

  async compare(by: StaffMember, b: { method: string; from: string; to: string; rows: [string, string][] }) {
    const from = nepal(b.from), to = new Date(nepal(b.to).getTime() + DAY);
    // One payment can be on several lines, for example a payment and later its refund. Only money coming in is compared.
    const theirs = new Map<string, { number: string; amountMinor: number }>(); let skipped = 0;
    for (const [number, text] of b.rows) {
      const amount = readAmount(text), key = number.toLowerCase();
      if (amount === null) throw badRequest('bad_amount', `“${text}” is not an amount`, { rows: `“${text}” is not an amount` });
      if (amount <= 0) { skipped++; continue; }
      const known = theirs.get(key);
      if (known) known.amountMinor += amount; else theirs.set(key, { number, amountMinor: amount });
    }

    const include = { order: { select: { id: true, number: true, name: true } } };
    const inRange = { OR: [{ paidAt: { gte: from, lt: to } }, { paidAt: null, createdAt: { gte: from, lt: to } }] };
    const numbers = [...theirs.values()].map((x) => x.number);
    const [ours, named] = await Promise.all([
      this.db.payment.findMany({ where: { gateway: b.method, receivedMinor: { not: null }, ...inRange }, include, orderBy: { createdAt: 'asc' } }),
      // A statement can name a payment from just outside these dates, or one we think was never paid.
      this.db.payment.findMany({ where: { gateway: b.method, OR: ['gatewayTransactionId', 'gatewayReference', 'merchantReference'].map((k) => ({ [k]: { in: numbers, mode: 'insensitive' } })) }, include }),
    ]);
    const all = new Map([...ours, ...named].map((p) => [p.id, p])), seen = new Set<string>();
    const row = (p: (typeof ours)[number]) => ({ order: p.order, number: p.gatewayTransactionId ?? p.merchantReference, status: p.status, oursMinor: p.receivedMinor, currency: p.currency, at: p.paidAt ?? p.createdAt });
    const byNumber = new Map<string, (typeof ours)[number]>();
    for (const p of all.values()) for (const n of [p.merchantReference, p.gatewayReference, p.gatewayTransactionId]) if (n) byNumber.set(n.toLowerCase(), p);

    let matched = 0, matchedMinor = 0;
    const amounts = [], unrecorded = [], unknown = [];
    for (const [key, t] of theirs) {
      const p = byNumber.get(key);
      if (!p) { unknown.push(t); continue; }
      seen.add(p.id);
      if (p.receivedMinor === null) unrecorded.push({ ...row(p), theirsMinor: t.amountMinor });
      else if (p.receivedMinor !== t.amountMinor) amounts.push({ ...row(p), theirsMinor: t.amountMinor });
      else { matched++; matchedMinor += t.amountMinor; }
    }
    const missing = ours.filter((p) => !seen.has(p.id)).map(row);

    // The other half: does everyone who paid have an eSIM, and did everyone with an eSIM pay? This does not need the statement.
    const short = { id: true, number: true, name: true };
    const [paidNoEsim, esimNoPayment] = await Promise.all([
      this.db.customerOrder.findMany({ where: { paymentStatus: 'paid', fulfilmentStatus: { not: 'fulfilled' }, payments: { some: { gateway: b.method, status: 'paid', paidAt: { gte: from, lt: to } } } }, select: short, orderBy: { createdAt: 'asc' }, take: 500 }),
      this.db.customerOrder.findMany({ where: { fulfilmentStatus: 'fulfilled', createdAt: { gte: from, lt: to }, payments: { none: { status: { in: ['paid', 'review'] }, receivedMinor: { not: null } } } }, select: short, orderBy: { createdAt: 'asc' }, take: 500 }),
    ]);
    const problems = amounts.length + unrecorded.length + unknown.length + missing.length + paidNoEsim.length + esimNoPayment.length;
    await this.db.$transaction((tx) => this.audit.write(tx, by, 'reconciliation.run', 'payment_method', b.method, null, { from: b.from, to: b.to, rows: b.rows.length, matched, problems }));
    return { matched, matchedMinor, skipped, problems, amounts, unrecorded, unknown, missing, paidNoEsim, esimNoPayment };
  }
}
