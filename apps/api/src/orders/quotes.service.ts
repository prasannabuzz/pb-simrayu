import { Inject, Injectable } from '@nestjs/common';
import { AppError, badRequest, conflict, notFound } from '../common/errors.ts';
import { Catalogue, onSale, packageView } from '../catalogue/catalogue.service.ts';
import { Db, type Tx } from '../db/db.service.ts';
import type { Coupon, Currency, PaymentStatus, Prisma } from '../generated/prisma/client.ts';
import { Settings } from '../platform-settings.ts';
import { discount, includedTax, lowestAllowed } from '../pricing/engine.ts';
import { Pricing } from '../pricing/pricing.service.ts';
import { Suppliers } from '../suppliers/registry.ts';

export const QUOTE_MINUTES = 15;
export interface QuoteRequest { packageSlug: string; quantity: number; currency: Currency; displayCurrency: Currency; coupon?: string }

/** Fixes a price, rate and discount for 15 minutes. */
@Injectable()
export class Quotes {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Pricing) private readonly pricing: Pricing, @Inject(Settings) private readonly settings: Settings, @Inject(Catalogue) private readonly catalogue: Catalogue, @Inject(Suppliers) private readonly suppliers: Suppliers) {}

  async create(r: QuoteRequest, topUpEsimId?: string, customerId?: string) {
    const p = await this.db.package.findFirst({
      where: { slug: r.packageSlug, ...onSale, kind: topUpEsimId ? 'topup' : 'sim' },
      include: { prices: true, destination: { include: { covers: true } }, sources: { orderBy: { priority: 'asc' }, take: 1, include: { supplierPackage: { include: { supplier: true, costs: { orderBy: { validFrom: 'desc' }, take: 1 } } } } } },
    });
    // Never sell what we could not order, for example after a supplier's credentials were removed.
    if (!p || !this.suppliers.connected(p.sources[0]!.supplierPackage.supplier)) throw notFound('Plan');
    if (topUpEsimId && !(await this.catalogue.topUpsFor(topUpEsimId)).some((t) => t.id === p.id)) throw badRequest('top_up_not_possible', 'This plan cannot be added to that eSIM');
    const cost = p.sources[0]!.supplierPackage.costs[0]!;
    const [settings, rate, coupon] = await Promise.all([this.settings.get('pricing'), this.pricing.currentRate(), r.coupon ? this.coupon(this.db, r.coupon, p.destination.slug, { topUp: !!topUpEsimId, customerId }) : null]);
    const priced = (c: Currency) => {
      const full = p.prices.find((x) => x.currency === c)!.amountMinor;
      if (!coupon) return { full, unitMinor: full, limited: false };
      return { full, ...discount(full, coupon.percent.toString(), lowestAllowed({ net: cost.netCost.toString(), minimum: cost.minimumPrice?.toString() ?? null }, c, rate.rate.toString(), settings)) };
    };
    const charge = priced(r.currency), shown = priced(r.displayCurrency);
    const subtotalMinor = charge.full * r.quantity, totalMinor = charge.unitMinor * r.quantity;
    const { price: _, ...snapshot } = packageView(p);
    const q = await this.db.quote.create({
      data: {
        packageId: p.id, supplierPackageId: p.sources[0]!.supplierPackageId, topUpEsimId, quantity: r.quantity, currency: r.currency, unitPriceMinor: charge.unitMinor,
        subtotalMinor, discountMinor: subtotalMinor - totalMinor, taxMinor: includedTax(totalMinor, settings.includedTaxPercent), totalMinor, couponId: coupon?.id,
        costSnapshot: cost.netCost, retailSnapshot: cost.recommendedRetail, costCurrency: cost.currency, fxRate: rate.rate, packageSnapshot: snapshot, displayCurrency: r.displayCurrency, displayMinor: shown.unitMinor * r.quantity, expiresAt: new Date(Date.now() + QUOTE_MINUTES * 60_000),
      },
    });
    return {
      id: q.id, package: snapshot, quantity: q.quantity, currency: q.currency, subtotalMinor, discountMinor: q.discountMinor, taxIncludedMinor: q.taxMinor, totalMinor, coupon: coupon && { code: coupon.code, percent: Number(coupon.percent), reduced: charge.limited },
      display: { currency: q.displayCurrency, totalMinor: q.displayMinor }, expiresAt: q.expiresAt,
    };
  }

  /** Finds a coupon that works right now. Wrong, ended and used-up codes all get the same answer. */
  async coupon(tx: Tx, code: string, destination: string, who: { topUp: boolean; customerId?: string }): Promise<Coupon> {
    const now = new Date();
    const c = await tx.coupon.findFirst({ where: { code: code.trim().toUpperCase(), active: true, startsAt: { lte: now }, endsAt: { gt: now }, OR: [{ ownerId: null }, { owner: { status: 'active' } }] } });
    if (!c || (c.destinations.length && !c.destinations.includes(destination)) || (await usedUp(tx, c)) || (c.kind === 'referral' && !(await this.settings.get('referrals', tx)).on)) throw badRequest('bad_coupon', 'That code does not work for this order', { coupon: 'That code does not work for this order' });
    if (c.kind === 'referral' && who.topUp) throw refused(FIRST_ONLY);
    // A guest's address is not known yet. It is checked when they order.
    const me = who.customerId ? await tx.customer.findUnique({ where: { id: who.customerId } }) : null;
    if (me) await checkOwner(tx, c, me.email, me.id);
    return c;
  }
}

const usedUp = async (tx: Tx, c: Coupon) => c.maxUses !== null && (await tx.couponRedemption.count({ where: { couponId: c.id, status: { not: 'released' } } })) >= c.maxUses;

/** Locks the coupon while it is counted, so two orders cannot take the last use. */
export async function redeem(tx: Tx, couponId: string, order: { id: string; email: string; customerId: string | null }) {
  const { email } = order;
  // Two orders from one address, with codes from two friends, must not both count as the first.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${email}))`;
  await tx.$queryRaw`SELECT id FROM coupon WHERE id = ${couponId}::uuid FOR UPDATE`;
  const c = await tx.coupon.findUniqueOrThrow({ where: { id: couponId } });
  const mine = await tx.couponRedemption.count({ where: { couponId, email, status: { not: 'released' } } });
  if (!c.active || mine >= c.perEmail || (await usedUp(tx, c))) throw conflict('coupon_used', 'That code has already been used. Remove it to continue.');
  await checkOwner(tx, c, email, order.customerId, order.id);
  await tx.couponRedemption.create({ data: { couponId, orderId: order.id, email, status: 'reserved' } });
}

const FIRST_ONLY = 'A friend’s code only works on your first order, and you can’t use your own.';
const refused = (message: string) => badRequest('coupon_refused', message, { coupon: message });
/** A friend's code is for someone new. A reward is for the customer who earned it. */
async function checkOwner(tx: Tx, c: Coupon, email: string, customerId: string | null, orderId?: string) {
  if (c.kind === 'promotion' || !c.ownerId) return;
  const owner = await tx.customer.findUniqueOrThrow({ where: { id: c.ownerId } }), own = owner.id === customerId || owner.email === email;
  if (c.kind === 'reward') { if (!own) throw refused('That code belongs to another customer. Use the email address it was sent to.'); return; }
  const mine: Prisma.CustomerOrderWhereInput = { OR: [{ email }, ...(customerId ? [{ customerId }] : [])], ...(orderId && { id: { not: orderId } }) };
  const before = own || (await tx.customerOrder.count({ where: { AND: [mine, { OR: [{ paymentStatus: { in: BOUGHT } }, { redemption: { status: { not: 'released' }, coupon: { kind: 'referral' } } }] }] } }));
  if (before) throw refused(FIRST_ONLY);
}
/** Money arrived at some point, even if it went back. */
const BOUGHT: PaymentStatus[] = ['paid', 'review', 'refund_pending', 'partially_refunded', 'refunded'];
export const quoteExpired = () => new AppError(409, 'quote_expired', 'We held this price for 15 minutes and that time is over. Check the price and order again.');
