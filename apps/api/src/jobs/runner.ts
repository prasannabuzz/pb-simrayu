import { Inject, Injectable, type BeforeApplicationShutdown } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { log } from '../common/context.ts';
import { CONFIG, type Config } from '../config.ts';
import { Jobs } from './jobs.service.ts';

/** Used by the worker process only. Moves due jobs from PostgreSQL to Redis and runs them. */
@Injectable()
export class JobRunner implements BeforeApplicationShutdown {
  private stops: (() => Promise<unknown>)[] = [];
  constructor(@Inject(CONFIG) private readonly config: Config, @Inject(Jobs) private readonly jobs: Jobs) {}

  async start(prefix = 'simrayu') {
    const url = new URL(this.config.redisUrl);
    const connection = { host: url.hostname, port: Number(url.port || 6379), db: Number(url.pathname.slice(1) || 0), username: url.username || undefined, password: url.password || undefined, tls: url.protocol === 'rediss:' ? {} : undefined, maxRetriesPerRequest: null };
    const queue = new Queue('outbox', { connection, prefix }), clock = new Queue('schedule', { connection, prefix });
    const worker = new Worker('outbox', (j) => this.jobs.run(j.data.id, j.data.attempts), { connection, prefix, concurrency: 10 });
    const timer = new Worker('schedule', async (j) => { await this.jobs.schedules.find((s) => s.name === j.name)?.run(); }, { connection, prefix, concurrency: 2 });
    const report = (err: Error) => log.error({ err }, 'redis problem');
    queue.on('error', report); clock.on('error', report); worker.on('error', report); timer.on('error', report);
    timer.on('failed', (j, err) => log.error({ err, schedule: j?.name }, 'scheduled work failed'));

    const keep = { removeOnComplete: true, removeOnFail: 1000 };
    for (const s of this.jobs.schedules) await clock.upsertJobScheduler(s.name, { every: s.everyMs }, { name: s.name, opts: keep });

    let running = true;
    const relay = (async () => {
      while (running) {
        try {
          const due = await this.jobs.claim();
          if (due.length) { await queue.addBulk(due.map((d) => ({ name: 'job', data: d, opts: { ...keep, jobId: `${d.id}-${d.attempts}-${Date.now()}` } }))); continue; }
        } catch (err) { log.error({ err }, 'could not hand over jobs'); }
        await new Promise((r) => setTimeout(r, 500));
      }
    })();
    this.stops.push(async () => { running = false; await relay; await Promise.all([worker.close(), timer.close()]); await Promise.all([queue.close(), clock.close()]); });
    log.info({ schedules: this.jobs.schedules.map((s) => s.name) }, 'worker started');
  }
  /** Lets running jobs finish. The database closes in a later step, so an order is not cut off half way. */
  async beforeApplicationShutdown() { await Promise.all(this.stops.map((s) => s())); }
}
