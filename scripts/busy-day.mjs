// Orders in every state staff can meet, so that each page of Operations has something real to show.
/** Waits for the worker, without waiting for its timers. */
export const becomes = (api, o, column, status) => api.until(`${o.number} to be ${status}`, async () => { await api.hurry(); return (await api.db.query(`SELECT "${column}" AS s FROM customer_order WHERE number = $1`, [o.number])).rows[0].s === status; });
/** One order that ends the way `what` says. */
export async function make(api, what, plan = 'thailand-5gb-30d') {
  const pay = async (o, outcome) => { const p = await api.send(`/orders/${o.number}/payments`, { token: o.token, body: { method: 'mock' } }); await api.send(`/mock/pay/${p.reference}`, { body: { outcome } }); await api.send('/payments/returned', { body: { method: 'mock', query: { reference: p.reference } } }); };
  if (what === 'delivered') { const o = await api.buy(plan); return { ...o, id: await api.id(o.number) }; }
  const o = await api.order(plan), id = await api.id(o.number);
  if (what === 'transfer' || what === 'promised') await api.send(`/orders/${o.number}/payments`, { token: o.token, body: { method: 'bank_transfer' } }); // Promised: asked for our bank details, and sent nothing yet.
  if (what === 'transfer') await api.send(`/orders/${o.number}/bank-transfer`, { token: o.token, body: { transactionNumber: `BANK-${o.number.slice(3)}` } });
  if (what === 'mismatch') { await pay(o, 'wrong_amount'); await becomes(api, o, 'paymentStatus', 'review'); }
  if (what === 'failed' || what === 'unknown') { await api.send('/mock/supplier/scenarios', { body: { packageSlug: plan, scenarios: [what === 'failed' ? 'out_of_stock' : 'timeout_lost'] } }); await pay(o, 'complete'); await becomes(api, o, 'fulfilmentStatus', what); }
  return { ...o, id };
}
export const ask = (api, email, orderNumber, message = 'The eSIM will not install on my phone. What should I do?') => api.send('/support', { body: { topic: 'Installing my eSIM', email, orderNumber, message } });

export async function busyDay(api) {
  const done = await make(api, 'delivered', 'india-5gb-30d'), refund = await make(api, 'delivered'), sent = await make(api, 'delivered', 'india-5gb-30d'), transfer = await make(api, 'transfer'), mismatch = await make(api, 'mismatch'), failed = await make(api, 'failed', 'japan-5gb-30d'), unknown = await make(api, 'unknown', 'india-3gb-15d'), unpaid = await make(api, 'unpaid');
  await api.act('support', `/ops/orders/${refund.id}/refunds`, { reason: 'The trip was cancelled' });
  await api.act('operations', `/ops/orders/${refund.id}/notes`, { text: 'Called the customer. They have not opened the eSIM.' });
  const r = await api.act('support', `/ops/orders/${sent.id}/refunds`, { reason: 'Bought twice by mistake', amountMinor: 50_000 });
  await api.act('finance', `/ops/refunds/${r.id}/decision`, { approve: true, note: 'Checked, no data was used' });
  const esim = (await api.act('operations', `/ops/orders/${done.id}`)).items[0].supplierOrders[0].esims[0].id;
  await api.act('operations', `/ops/orders/${done.id}/supplier-refunds`, { esimIds: [esim], reason: 'installation_failed', notes: '' });
  await ask(api, done.email, done.number); await ask(api, 'someone.with.a.very.long.address.indeed@example.com', 'SR-NOTREAL');
  const { items: [ticket] } = await api.act('support', `/ops/tickets?search=${done.number}`);
  await api.act('support', `/ops/tickets/${ticket.id}/notes`, { text: 'The phone is a Pixel 8, so it should work.' });
  const [supplier] = await api.act('operations', '/ops/suppliers');
  return { done, refund, sent, transfer, mismatch, failed, unknown, unpaid, supplier };
}
