import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { randomToken, sha256 } from '../common/crypto.ts';
import { AppError, notFound } from '../common/errors.ts';
import { Db, type Tx } from '../db/db.service.ts';
import type { CustomerOrder } from '../generated/prisma/client.ts';
import type { Req } from '../identity/auth.ts';

export type Level = 'link' | 'full';
const LIFE: Record<string, number> = { checkout: 24 * 3_600_000, code: 30 * 60_000, link: 90 * 24 * 3_600_000 };

/**
 * Who may open an order.
 * "full": its signed-in owner, the browser that placed it (for a day), or someone who entered the emailed code (for 30 minutes).
 * "link": the emailed link alone. It shows progress, but not the QR code, because emails get forwarded.
 */
@Injectable()
export class OrderAccessService {
  constructor(@Inject(Db) private readonly db: Db) {}

  async grant(tx: Tx, orderId: string, how: 'checkout' | 'code' | 'link'): Promise<string> {
    const token = randomToken();
    await tx.orderAccess.create({ data: { orderId, tokenHash: sha256(token), level: how === 'link' ? 'link' : 'full', expiresAt: new Date(Date.now() + LIFE[how]!) } });
    return token;
  }

  /** The answer for someone else's order is the same as for one that does not exist. */
  async open(req: Request, number: string, need: Level = 'link'): Promise<{ order: CustomerOrder; level: Level }> {
    const order = await this.db.customerOrder.findUnique({ where: { number: number.toUpperCase() } });
    const customer = (req as Req).customer, token = req.headers['x-order-token'];
    let level: Level | undefined;
    if (order && customer && order.customerId === customer.id) level = 'full';
    else if (order && typeof token === 'string') level = (await this.db.orderAccess.findFirst({ where: { orderId: order.id, tokenHash: sha256(token), expiresAt: { gt: new Date() } } }))?.level as Level | undefined;
    if (!order || !level) throw notFound('Order');
    if (need === 'full' && level !== 'full') throw new AppError(403, 'code_required', 'Enter the code we email you to continue');
    return { order, level };
  }
}
