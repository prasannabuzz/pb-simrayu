import { Inject, Injectable } from '@nestjs/common';
import { BY_CUSTOMER } from '../cms/testimonials.controller.ts';
import { badRequest, conflict, notFound } from '../common/errors.ts';
import { CONFIG, environmentAllowed, type Config } from '../config.ts';
import { Db, lockOrder } from '../db/db.service.ts';
import type { CustomerOrder } from '../generated/prisma/client.ts';
import { Audit } from '../identity/audit.service.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import { DELETED, Notify } from '../notify/notify.service.ts';
import { OrderAccessService } from '../orders/access.service.ts';
import { Orders, stage } from '../orders/orders.service.ts';
import { Settings } from '../platform-settings.ts';

const DAY = 86_400_000;
/** How often to look whether the trip is over, when to stop looking, and how long to leave a customer alone after asking once. */
const LOOK_AGAIN = 3 * DAY, GIVE_UP = 180 * DAY, QUIET = 90 * DAY;
/** The form shows these words, and they are saved with the comment as proof. Ask the lawyer before changing them. */
export const AGREEMENT = 'SIMrayu may show my comment on its website and in its app, with the name below and the place I travelled to. I can ask for it to be removed at any time.';
const nepalDay = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', day: 'numeric', month: 'long', year: 'numeric' });
type Plan = { days: number; destination: { name: string } };

/** What a customer says after a trip. It is private, unless they tick the box: then it also waits in the CMS as a testimonial. */
@Injectable()
export class Feedback {
  constructor(
    @Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Settings) private readonly settings: Settings, @Inject(Orders) private readonly orders: Orders,
    @Inject(OrderAccessService) private readonly access: OrderAccessService, @Inject(Notify) private readonly notify: Notify, @Inject(Audit) private readonly audit: Audit, @Inject(CONFIG) private readonly config: Config,
  ) {
    jobs.on('feedback.ask', (p) => this.ask(p.orderId));
  }

  /** Top-ups have no form of their own: they belong to a trip that has one. */
  private open(o: CustomerOrder, kind: string) { return stage(o) === 'ready' && kind === 'sim' && o.email !== DELETED && environmentAllowed(this.config.env, o.environment); }

  async form(o: CustomerOrder) {
    const [item, sent] = await Promise.all([this.db.orderItem.findFirstOrThrow({ where: { orderId: o.id } }), this.db.feedback.count({ where: { orderId: o.id } })]);
    return { state: sent ? 'sent' : this.open(o, item.kind) ? 'open' : 'closed', place: (item.packageSnapshot as unknown as Plan).destination.name, agreement: AGREEMENT };
  }

  async give(orderId: string, b: { rating: number; text: string; share: boolean; name: string }) {
    if (b.share && (b.text.length < 15 || !b.name)) throw badRequest('invalid', 'Check the highlighted details', { ...(b.text.length < 15 && { text: 'Write a little more, so others can learn from it' }), ...(!b.name && { name: 'Enter the name to show' }) });
    await this.db.$transaction(async (tx) => {
      // Locked, so two clicks count once, and an account being deleted at this moment can't leave the words behind.
      const o = await lockOrder(tx, orderId);
      if (o.email === DELETED) throw notFound('Order');
      if (await tx.feedback.count({ where: { orderId } })) throw conflict('already_sent', 'You already told us about this trip. Thank you.');
      if (!this.open(o, o.items[0]!.kind)) throw conflict('not_open', 'This order can’t be rated');
      await tx.feedback.create({ data: { orderId, rating: b.rating, text: b.text } });
      // Staff may have added this customer's words already, with the permission they got in writing.
      if (!b.share || (await tx.testimonial.count({ where: { orderId } }))) return;
      const t = await tx.testimonial.create({ data: { orderId, text: b.text, name: b.name, addedBy: BY_CUSTOMER, permission: `They ticked this on the feedback form on ${nepalDay.format(new Date())}: “${AGREEMENT}”` } });
      await this.audit.write(tx, 'system', 'testimonial.shared_by_customer', 'testimonial', t.id, null, { order: o.number });
    });
  }

  /** Asks once, after the plan has ended. The job runs again every few days until then. */
  private async ask(orderId: string) {
    if (!(await this.settings.get('feedback')).emails) return;
    const o = await this.db.customerOrder.findUniqueOrThrow({ where: { id: orderId }, include: { items: true, events: { where: { dimension: 'delivery', to: 'available' }, take: 1 } } });
    const plan = o.items[0]!.packageSnapshot as unknown as Plan;
    if (!this.open(o, o.items[0]!.kind)) return;
    if (!(await this.ended(o, plan.days))) {
      if (Date.now() - (o.events[0]?.at ?? o.createdAt).getTime() < GIVE_UP) await this.jobs.add(this.db, 'feedback.ask', { orderId }, { delayMs: LOOK_AGAIN });
      return;
    }
    await this.db.$transaction(async (tx) => {
      const now = await lockOrder(tx, orderId);
      if (!this.open(now, now.items[0]!.kind) || (await tx.feedback.count({ where: { orderId } }))) return;
      // One at a time for each address, so two trips that end together bring one email.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`feedback:${now.email}`}))`;
      if (await tx.notification.count({ where: { template: 'feedback_ask', OR: [{ orderId }, { recipient: now.email, createdAt: { gt: new Date(Date.now() - QUIET) } }] } })) return;
      await this.notify.queue(tx, 'feedback_ask', now.email, { number: now.number, place: plan.destination.name, token: await this.access.grant(tx, orderId, 'link') }, orderId);
    });
  }
  /** At least one eSIM has ended and none is in use. An eSIM that was never used says nothing about a trip. */
  private async ended(o: CustomerOrder, days: number): Promise<boolean> {
    const esims = await this.db.esim.findMany({ where: { supplierOrder: { item: { orderId: o.id } } }, select: { id: true } });
    let over = false;
    for (const { id } of esims) {
      const u = await this.orders.usage(o, id).catch(() => null), first = await this.db.esimUsage.findFirst({ where: { esimId: id, status: 'active' }, orderBy: { at: 'asc' } });
      // Some suppliers never say when a plan ends. Then we count its days from when we first saw it in use.
      if (u?.status === 'finished' || u?.status === 'expired' || (u?.expiresAt ? u.expiresAt.getTime() < Date.now() : first && Date.now() - first.at.getTime() >= days * DAY)) over = true;
      else if (u?.status === 'active') return false;
    }
    return over;
  }
}
