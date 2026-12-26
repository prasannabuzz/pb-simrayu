import { Inject, Injectable } from '@nestjs/common';
import { log, requestId, withRequestId } from '../common/context.ts';
import { Db, type Tx } from '../db/db.service.ts';
import type { OutboxJob, Prisma } from '../generated/prisma/client.ts';

export interface JobTypes {
  'payment.check': { paymentId: string };
  'payment.late': { paymentId: string };
  'payment.webhook': { eventId: string };
  'order.expire': { orderId: string };
  'fulfil': { itemId: string; tries: number };
  'supplier.search': { supplierOrderId: string };
  'installation.fetch': { supplierOrderId: string };
  'webhook.process': { eventId: string };
  'refund.execute': { refundId: string };
  'notify': { notificationId: string };
  'feedback.ask': { orderId: string };
  'referral.reward': { orderId: string; percent: number };
  'prices.recalculate': { reason: string };
  'content.publish': { revisionId: string };
}
type Handler = (payload: any, job: { attempts: number }) => Promise<void>;
export interface Schedule { name: string; everyMs: number; run: () => Promise<void> }

const MAX_ATTEMPTS = 8;
/** Longer than any supplier or gateway timeout, so a job that is still running is not started again. */
const LEASE_MS = 5 * 60_000;

/**
 * Work is written to PostgreSQL in the same transaction as the change that needs it. Redis only carries it to a worker.
 * If Redis loses a job, its lease runs out and it is sent again, so every handler must be safe to run twice.
 */
@Injectable()
export class Jobs {
  private readonly handlers = new Map<string, Handler>();
  readonly schedules: Schedule[] = [];
  constructor(@Inject(Db) private readonly db: Db) {}

  on<T extends keyof JobTypes>(type: T, handler: (payload: JobTypes[T], job: { attempts: number }) => Promise<void>) { this.handlers.set(type, handler); }
  every(name: string, everyMs: number, run: () => Promise<void>) { this.schedules.push({ name, everyMs, run }); }

  /** `dedupeKey` makes a second request for the same work do nothing. */
  async add<T extends keyof JobTypes>(tx: Tx, type: T, payload: JobTypes[T], o: { delayMs?: number; at?: Date; dedupeKey?: string } = {}) {
    await tx.outboxJob.createMany({
      data: [{ type, payload: payload as Prisma.InputJsonObject, dedupeKey: o.dedupeKey, runAfter: o.at ?? new Date(Date.now() + (o.delayMs ?? 0)), requestId: requestId() }],
      skipDuplicates: true,
    });
  }

  /** Takes jobs that are due. Several workers can call this at once and never get the same job. */
  claim(limit = 50): Promise<Pick<OutboxJob, 'id' | 'attempts'>[]> {
    const now = new Date(); // Our clock, not the database's, because that is what `runAfter` was written with.
    return this.db.$queryRaw`
      UPDATE outbox_job SET status = 'dispatched', "leaseUntil" = ${new Date(now.getTime() + LEASE_MS)}::timestamptz
      WHERE id IN (SELECT id FROM outbox_job
        WHERE (status = 'pending' AND "runAfter" <= ${now}::timestamptz) OR (status = 'dispatched' AND "leaseUntil" < ${now}::timestamptz)
        ORDER BY "runAfter" LIMIT ${limit} FOR UPDATE SKIP LOCKED)
      RETURNING id, attempts`;
  }

  /** `attempts` must match what was claimed, so a copy left in Redis does nothing. */
  async run(id: string, attempts: number): Promise<void> {
    const mine = await this.db.outboxJob.updateMany({ where: { id, status: 'dispatched', attempts }, data: { attempts: { increment: 1 }, leaseUntil: new Date(Date.now() + LEASE_MS) } });
    if (!mine.count) return;
    const job = await this.db.outboxJob.findUniqueOrThrow({ where: { id } });
    await withRequestId(job.requestId, async () => {
      try {
        const handler = this.handlers.get(job.type);
        if (!handler) throw new Error(`No handler for ${job.type}`);
        await handler(job.payload, { attempts: job.attempts });
        await this.db.outboxJob.update({ where: { id }, data: { status: 'done', finishedAt: new Date(), lastError: null } });
      } catch (err) {
        const last = job.attempts >= MAX_ATTEMPTS;
        log.error({ err, job: job.type, attempts: job.attempts }, last ? 'job gave up' : 'job failed, will retry');
        await this.db.outboxJob.update({ where: { id }, data: { status: last ? 'failed' : 'pending', runAfter: new Date(Date.now() + backoff(job.attempts)), lastError: String(err).slice(0, 500) } });
        if (last) await this.alert(this.db, 'job_failed', 'urgent', `Background job ${job.type} failed ${MAX_ATTEMPTS} times`, `job:${id}`);
      }
    });
  }

  /** Runs everything that is due, in this process. For tests and scripts. */
  async drain() {
    for (let batch = await this.claim(); batch.length; batch = await this.claim()) for (const j of batch) await this.run(j.id, j.attempts);
  }

  /** Raises something for a person to look at. The same problem is raised once. */
  async alert(tx: Tx, kind: string, severity: 'urgent' | 'normal', message: string, dedupeKey: string, orderId?: string) {
    const { count } = await tx.alert.createMany({ data: [{ kind, severity, message, dedupeKey, orderId }], skipDuplicates: true });
    if (count) log.warn({ alert: kind, severity, orderId }, message);
  }
}

/** 10 s, 20 s, 40 s and so on, up to 30 minutes. */
export const backoff = (attempt: number) => Math.min(10_000 * 2 ** (attempt - 1), 30 * 60_000);
