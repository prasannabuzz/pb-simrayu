import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.ts';
import { CONFIG, type Config } from '../config.ts';
import type { Tx } from '../db/db.service.ts';
import { JobRunner } from '../jobs/runner.ts';
import { Mailer } from '../notify/mailer.ts';
import { changeDelivery } from '../orders/states.ts';
import { testKit } from './kit.ts';

const kit = testKit(5);

test('a real worker process setup delivers orders through Redis, and recovers a job Redis lost', { timeout: 40_000 }, async () => {
  const lost = await kit.paid();
  // Claimed, handed to Redis, then Redis lost it: the lease ran out with nothing done.
  const claimed = await kit.jobs.claim();
  assert.ok(claimed.length);
  await kit.db.outboxJob.updateMany({ where: { id: { in: claimed.map((c) => c.id) } }, data: { leaseUntil: new Date(Date.now() - 1000) } });

  // Built the same way as worker.ts, without a web server.
  const worker = await NestFactory.createApplicationContext(AppModule.with(kit.app.get<Config>(CONFIG)), { logger: ['error'] });
  try {
    await worker.get(JobRunner).start(`test-${process.pid}`);
    const orders = [lost, await kit.paid(), await kit.paid(), await kit.paid({ quantity: 2 })];
    const until = Date.now() + 25_000;
    let states: string[] = [];
    while (Date.now() < until) {
      states = await Promise.all(orders.map((o) => kit.state(o.id)));
      if (states.every((s) => s === 'paid/fulfilled/sent')) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    assert.deepEqual(new Set(states), new Set(['paid/fulfilled/sent']));
    assert.equal(await kit.db.esim.count(), 5);
  } finally { await worker.close(); }
});

test('stopping the worker lets a running job finish first', { timeout: 20_000 }, async () => {
  const o = await kit.paid();
  const worker = await NestFactory.createApplicationContext(AppModule.with(kit.app.get<Config>(CONFIG)), { logger: ['error'] });
  let stopped!: Promise<void>;
  // Holding the order keeps the job busy while the worker is told to stop.
  await kit.db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM customer_order WHERE id = ${o.id}::uuid FOR UPDATE`;
    await worker.get(JobRunner).start(`stop-${process.pid}`);
    for (let i = 0; i < 100 && !(await kit.db.outboxJob.count({ where: { type: 'fulfil', status: 'dispatched', attempts: 1 } })); i++) await new Promise((r) => setTimeout(r, 50));
    stopped = worker.close();
    await new Promise((r) => setTimeout(r, 500));
  });
  await stopped;
  assert.match(await kit.state(o.id), /^paid\/fulfilled\//);
  assert.equal(await kit.db.outboxJob.count({ where: { lastError: { not: null } } }), 0);
});

/** Makes a change, then keeps it unsaved until something else is waiting for the same order. */
const saveOnceSomeoneWaits = (change: (tx: Tx) => Promise<unknown>, started: () => void = () => {}) => kit.db.$transaction(async (tx) => {
  await change(tx);
  started();
  for (let i = 0; i < 100; i++) {
    const [row] = await kit.db.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.fail('Nothing waited for the order');
});

test('the "eSIM is ready" email goes once, even when the customer opens the order while it is being sent', async (t) => {
  const o = await kit.paid(), mailer = kit.app.get(Mailer), send = mailer.send.bind(mailer);
  let sent = 0, opening: Promise<unknown> | undefined;
  t.mock.method(mailer, 'send', async (m: Parameters<Mailer['send']>[0]) => {
    await send(m);
    if (m.to !== o.email || !/ready/.test(m.subject)) return;
    sent++;
    // The mail server has the email. Before we can record that, the customer opens the order.
    if (!opening) await new Promise<void>((started) => { opening = saveOnceSomeoneWaits((tx) => changeDelivery(tx, o.id, 'delivered', 'customer'), started); });
  });
  await kit.drain();
  assert.ok(opening);
  await opening;
  await kit.later(3);
  assert.equal(sent, 1);
  assert.equal(await kit.state(o.id), 'paid/fulfilled/delivered');
  const [n] = await kit.db.notification.findMany({ where: { orderId: o.id, template: 'esim_ready' } });
  assert.equal(n!.status, 'sent');
});
test('a customer can open the order at the moment "sent" is being saved', async () => {
  const o = await kit.delivered();
  await kit.db.customerOrder.update({ where: { id: o.id }, data: { deliveryStatus: 'available' } });
  let opened!: ReturnType<typeof o.b.get>;
  await saveOnceSomeoneWaits((tx) => changeDelivery(tx, o.id, 'sent', 'system'), () => { opened = o.b.get(`/orders/${o.number}/esims`, { token: o.token }); });
  assert.equal((await opened).status, 200);
  assert.equal(await kit.state(o.id), 'paid/fulfilled/delivered');
});
