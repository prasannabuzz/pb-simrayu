import type { NormalizedPackage } from './adapter.ts';
import type { AiraloSupplier } from './airalo.adapter.ts';

const EXPECTED = { 'test-insufficient-balance-7days-1gb': 'no_credit', 'test-maintenance-mode-7days-1gb': 'maintenance', 'test-disabled-top-up-7days-1gb': 'out_of_stock', 'test-not-enough-7days-1gb': 'low_stock', 'test-out-of-stock-7days-1gb': 'out_of_stock' };
/** Sandbox accounts allow five requests a second for each address. */
const pause = () => new Promise((r) => setTimeout(r, 300));

/**
 * Walks through everything we use, against Airalo's sandbox. Returns the number of problems.
 * It never prints activation codes, and shows only the end of each ICCID.
 */
export async function checkAiralo(a: AiraloSupplier, say: (line: string) => void, o: { refund?: boolean } = {}): Promise<number> {
  if (a.environment !== 'sandbox') throw new Error('This check makes orders, so it only runs with sandbox credentials');
  let problems = 0;
  const step = async <T>(name: string, run: () => Promise<[result: T, detail: string]>): Promise<T | undefined> => {
    await pause();
    try { const [result, detail] = await run(); say(`ok    ${name}: ${detail}`); return result; }
    catch (e) { problems++; say(`FAIL  ${name}: ${e instanceof Error ? e.message : e}`); return undefined; }
  };
  const need = (ok: unknown, why: string) => { if (!ok) throw new Error(why); };
  const reference = (n: number) => `CHECK-${Date.now().toString(36).toUpperCase()}-F${n}`;

  const safe = await step('Sign-in and sandbox check', async () => { const yes = await a.isReallySandbox(); need(yes, 'these credentials did not behave like a sandbox. Nothing was ordered'); return [yes, 'this is a sandbox account']; });
  if (!safe) return problems;

  const list = (await step('Catalogue', async () => {
    const all: NormalizedPackage[] = [];
    for await (const p of a.syncCatalogue()) all.push(p);
    need(all.length, 'it is empty');
    return [all, `${all.filter((p) => p.kind === 'sim').length} plans and ${all.filter((p) => p.kind === 'topup').length} top-ups in ${new Set(all.map((p) => p.location.externalId)).size} places`];
  })) ?? [];
  await step('Credit', async () => { const c = await a.getCredit(); return [c, c ? `${c.currency} ${c.amount}` : 'no figure given']; });
  for (const [id, reason] of Object.entries(EXPECTED)) {
    await step(`Test package "${id}"`, async () => { const r = await a.createOrder({ ourReference: reference(0), externalPackageId: id, quantity: 1 }); need(r.state === 'rejected' && r.reason === reason, `expected "${reason}", got ${r.state === 'rejected' ? `"${r.reason}"` : r.state}`); return [r, reason]; });
  }

  const canTopUp = new Set(list.filter((p) => p.kind === 'topup').flatMap((p) => p.parentExternalIds));
  const plan = list.filter((p) => p.kind === 'sim' && !p.attributes.unlimited && canTopUp.has(p.externalId)).sort((x, y) => Number(x.netCost) - Number(y.netCost))[0];
  if (!plan) { say('FAIL  No plan with a top-up was found, so no order was made'); return problems + 1; }
  const buy = (n: number) => step(`Order ${plan.title}`, async () => {
    const ourReference = reference(n), r = await a.createOrder({ ourReference, externalPackageId: plan.externalId, quantity: 1 });
    need(r.state === 'fulfilled', r.state === 'rejected' ? `refused: ${r.detail ?? r.reason}` : `the answer was "${r.state}"`);
    const order = (r as Extract<typeof r, { state: 'fulfilled' }>).order;
    need(order.esims.length === 1 && order.esims[0]!.installation, 'the eSIM or its installation details are missing');
    return [{ iccid: order.esims[0]!.iccid, ourReference, id: order.externalOrderId }, `eSIM …${order.esims[0]!.iccid.slice(-4)}`];
  });
  const first = await buy(1);
  if (!first) return problems;
  await step('Find the order by our reference', async () => { const f = await a.findOrderByReference(first.ourReference); need(f?.externalOrderId === first.id, 'it was not found'); need(!(await a.findOrderByReference(first.ourReference.slice(0, -1))), 'part of a reference also matched'); return [f, 'found, and part of a reference finds nothing']; });
  await step('Installation details', async () => { const i = await a.getInstallation(first.iccid); need(i?.activationCode.startsWith('LPA:1$'), 'the activation code has an unexpected form'); return [i, 'present']; });
  await step('Usage', async () => { const u = await a.getUsage(first.iccid); return [u, `${u.status}, ${u.remainingMb ?? '?'} of ${u.totalMb ?? '?'} MB left`]; });
  const topUps = await step('Top-ups for this eSIM', async () => { const t = await a.listTopUps(first.iccid); need(t.length, 'none were offered'); return [t, `${t.length} offered`]; });
  if (topUps) await step('Buy a top-up', async () => { const r = await a.createOrder({ ourReference: reference(2), externalPackageId: topUps[0]!, quantity: 1, topUpIccid: first.iccid }); need(r.state === 'fulfilled', r.state === 'rejected' ? `refused: ${r.detail ?? r.reason}` : `the answer was "${r.state}"`); return [r, 'added']; });
  if (o.refund) {
    const second = await buy(3);
    if (second) await step('Ask for a refund', async () => { const r = await a.requestRefund([second.iccid], 'other', 'Integration test'); need(r.state === 'requested', r.state === 'refused' ? `refused: ${r.detail}` : 'no clear answer'); return [r, 'accepted for review']; });
  }
  return problems;
}
