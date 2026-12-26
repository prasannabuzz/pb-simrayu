import { Inject, Injectable } from '@nestjs/common';
import { randomCode } from '../common/crypto.ts';
import { conflict, isUniqueViolation } from '../common/errors.ts';
import { Db, lockOrder, type Tx } from '../db/db.service.ts';
import { Audit } from '../identity/audit.service.ts';
import type { StaffMember } from '../identity/auth.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import { Notify } from '../notify/notify.service.ts';
import { Settings, type SETTINGS } from '../platform-settings.ts';
import type { z } from 'zod';

const DAY = 86_400_000;
const nepalDay = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', day: 'numeric', month: 'long', year: 'numeric' });
/** A friend's code has no last day of its own. The switch in Operations ends them all. */
const NO_END = new Date('2099-12-31T00:00:00Z');

/**
 * A customer's code gives a friend a discount on their first order. The customer gets a discount code once that order can no longer be refunded.
 * Both are coupons, so the same rules protect the price, and the same lock stops a code being used twice.
 */
@Injectable()
export class Referrals {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Settings) private readonly settings: Settings, @Inject(Notify) private readonly notify: Notify, @Inject(Audit) private readonly audit: Audit) {
    jobs.on('referral.reward', (p) => this.reward(p.orderId, p.percent));
  }

  async mine(customerId: string) {
    const s = await this.settings.get('referrals');
    const code = await this.db.coupon.findFirst({ where: { ownerId: customerId, kind: 'referral' } });
    const [friends, rewards] = await Promise.all([
      code ? this.db.couponRedemption.count({ where: { couponId: code.id, status: 'used' } }) : 0,
      this.db.coupon.findMany({ where: { ownerId: customerId, kind: 'reward' }, include: { _count: { select: { redemptions: { where: { status: { not: 'released' } } } } } }, orderBy: { startsAt: 'desc' }, take: 100 }),
    ]);
    // Only how many friends, never who or what they bought.
    return { on: s.on && code?.active !== false, friendPercent: s.friendPercent, rewardPercent: s.rewardPercent, holdDays: s.holdDays, maxPerYear: s.maxPerYear, code: s.on && code?.active ? code.code : null, friends,
      rewards: rewards.map((r) => ({ code: r.code, percent: Number(r.percent), endsAt: r.endsAt, state: r._count.redemptions ? 'used' : !r.active || r.endsAt < new Date() ? 'ended' : 'ready' })) };
  }
  /** Makes the customer's code the first time they ask. Asking again gives the same one. */
  async start(customerId: string) {
    const { on, friendPercent } = await this.settings.get('referrals');
    if (!on) throw conflict('referrals_off', 'Friend codes are not available right now');
    const mine = () => this.db.coupon.count({ where: { ownerId: customerId, kind: 'referral' } });
    for (let tries = 0; tries < 5 && !(await mine()); tries++) {
      try { await this.db.coupon.create({ data: { code: randomCode(8), percent: friendPercent, startsAt: new Date(), endsAt: NO_END, kind: 'referral', ownerId: customerId } }); }
      catch (e) { if (!isUniqueViolation(e)) throw e; } // Two clicks at once, or a code that is already taken.
    }
    return this.mine(customerId);
  }
  /** For the page a shared link opens. */
  async look(code: string) {
    const s = await this.settings.get('referrals');
    const c = s.on ? await this.db.coupon.findFirst({ where: { code: code.trim().toUpperCase(), kind: 'referral', active: true, owner: { status: 'active' } } }) : null;
    return c ? { works: true, percent: Number(c.percent) } : { works: false, percent: null };
  }

  /** An order was paid. If a friend's code brought it, the thank-you waits until a refund is no longer likely. What was promised today is what they get. */
  async bought(tx: Tx, orderId: string) {
    if (!(await tx.couponRedemption.count({ where: { orderId, coupon: { kind: 'referral' } } }))) return;
    const s = await this.settings.get('referrals', tx);
    await this.jobs.add(tx, 'referral.reward', { orderId, percent: s.rewardPercent }, { delayMs: s.holdDays * DAY, dedupeKey: `reward:${orderId}` });
  }
  private async reward(orderId: string, percent: number) {
    await this.db.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (order.paymentStatus === 'refunded' || (await tx.coupon.count({ where: { forOrderId: orderId } }))) return;
      const undecided = !['paid', 'partially_refunded'].includes(order.paymentStatus) || order.fulfilmentStatus !== 'fulfilled' || (await tx.refund.count({ where: { orderId, status: { in: ['requested', 'processing', 'manual'] } } }));
      if (undecided) return this.jobs.add(tx, 'referral.reward', { orderId, percent }, { delayMs: DAY });
      const { coupon } = await tx.couponRedemption.findUniqueOrThrow({ where: { orderId }, include: { coupon: true } }), { ownerId } = coupon;
      if (!ownerId) return; // The account was deleted.
      await tx.$queryRaw`SELECT id FROM customer WHERE id = ${ownerId}::uuid FOR UPDATE`; // Counted one at a time, so the yearly limit holds.
      const s = await this.settings.get('referrals', tx), owner = await tx.customer.findUniqueOrThrow({ where: { id: ownerId } });
      // A code that staff switched off for misuse earns nothing more.
      if (owner.status !== 'active' || !coupon.active) return;
      if ((await tx.coupon.count({ where: { ownerId, kind: 'reward', startsAt: { gt: new Date(Date.now() - 365 * DAY) } } })) >= s.maxPerYear) return;
      const code = randomCode(10), endsAt = new Date(Date.now() + s.validDays * DAY);
      await tx.coupon.create({ data: { code, percent, startsAt: new Date(), endsAt, maxUses: 1, kind: 'reward', ownerId, forOrderId: orderId } });
      await this.notify.queue(tx, 'referral_reward', owner.email, { name: owner.name, code, percent, until: nepalDay.format(endsAt) });
    });
  }

  // ── Operations ──
  /** A new discount counts for every friend's code at once. Rewards already given stay as they are. */
  async change(by: StaffMember, value: z.output<typeof SETTINGS.referrals>) {
    await this.db.$transaction(async (tx) => {
      const before = await this.settings.get('referrals', tx);
      await this.settings.set(tx, 'referrals', value);
      await tx.coupon.updateMany({ where: { kind: 'referral' }, data: { percent: value.friendPercent } });
      await this.audit.write(tx, by, 'referrals.changed', 'setting', 'referrals', before, value);
    });
    return this.settings.get('referrals');
  }
  async switchCode(by: StaffMember, id: string, active: boolean, note: string) {
    await this.db.$transaction(async (tx) => {
      const c = await tx.coupon.findFirstOrThrow({ where: { id, kind: 'referral', ownerId: { not: null } } });
      await tx.coupon.update({ where: { id }, data: { active } });
      await this.audit.write(tx, by, active ? 'referral_code.on' : 'referral_code.off', 'coupon', id, { active: c.active }, { active, note });
    });
  }
}
