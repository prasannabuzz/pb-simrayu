import { randomUUID } from 'node:crypto';
import type { GatewayStatus, PaymentGateway, PaymentStart } from './gateway.ts';

/**
 * Tries a company's sandbox. Starts a small payment and asks about it. With `wait`, a person pays on the page it prints, and the amount is compared.
 * With `refund`, that payment is then refunded in full. Returns the number of problems.
 */
export async function checkGateway(g: PaymentGateway, say: (line: string) => void, web: string, o: { wait?: boolean; refund?: boolean; everyMs?: number; forMs?: number } = {}): Promise<number> {
  if (g.environment !== 'sandbox') throw new Error('This check starts payments, so it only runs with sandbox settings');
  let problems = 0;
  const bad = (line: string) => { problems++; say(`FAIL  ${line}`); };
  for (const currency of g.currencies) {
    const at = `${g.name}, ${currency}`, reference = `CHECK-${Date.now().toString(36).toUpperCase()}`, back = `${web}/pay/${reference}/back/${g.code}/${reference}`;
    // An amount with paisa, because that is where rupees and paisa are mixed up.
    const p: PaymentStart = { id: randomUUID(), merchantReference: reference, gatewayReference: null, amountMinor: currency === 'NPR' ? 15_050 : 150, currency, expiresAt: null, orderNumber: reference, returnUrl: back, cancelUrl: `${back}/check` };
    try {
      const s = await g.start(p);
      p.gatewayReference = s.gatewayReference; p.expiresAt = s.expiresAt;
      let page = '';
      if (s.action.kind === 'redirect') page = s.action.url;
      if (s.action.kind === 'form') {
        const r = await fetch(s.action.url, { method: 'POST', body: new URLSearchParams(s.action.fields), redirect: 'manual', signal: AbortSignal.timeout(15_000) });
        page = r.headers.get('location') ?? '';
        if (r.status >= 400 || !page) { bad(`${at}: the signed form was refused with ${r.status}`); continue; }
        page = new URL(page, s.action.url).href;
      }
      say(`ok    ${at}: a payment starts`);
      const first = await g.verify(p);
      if (first.state !== 'pending') { bad(`${at}: a payment nobody made is "${first.state}", not "pending"`); continue; }
      say(`ok    ${at}: nobody has paid, and it says so`);
      if (!o.wait) continue;
      say(`      Pay ${currency} ${(p.amountMinor / 100).toFixed(2)} here with a test account:\n      ${page}`);
      let last: GatewayStatus = await g.verify(p);
      for (const end = Date.now() + (o.forMs ?? 10 * 60_000); last.state === 'pending' && Date.now() < end;) { await new Promise((r) => setTimeout(r, o.everyMs ?? 5000)); last = await g.verify(p); }
      if (last.state !== 'complete') { bad(`${at}: it ended as "${last.state}"`); continue; }
      if (last.amountMinor !== p.amountMinor || last.currency !== currency) { bad(`${at}: expected ${p.amountMinor}, but it says ${last.amountMinor} ${last.currency}`); continue; }
      say(`ok    ${at}: paid, and the amount is exact. Transaction ${last.transactionId}, fee ${(last.feeMinor / 100).toFixed(2)}`);
      if (!o.refund || !g.refund) continue;
      const r = await g.refund({ refundId: randomUUID(), transactionId: last.transactionId, amountMinor: p.amountMinor, currency, full: true });
      if (r.state !== 'done') { bad(`${at}: the refund was "${r.state}"${'reason' in r && r.reason ? `: ${r.reason}` : ''}`); continue; }
      const after = await g.verify(p);
      if (after.state === 'check') say(`ok    ${at}: refunded, and it says so`); else bad(`${at}: refunded, but it still says "${after.state}"`);
    } catch (e) { const cause = (e as { cause?: { code?: string } }).cause?.code; bad(`${at}: ${e instanceof Error ? e.message : e}${cause ? ` (${cause})` : ''}`); }
  }
  return problems;
}
