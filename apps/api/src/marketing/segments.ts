import { z } from 'zod';
import { Prisma } from '../generated/prisma/client.ts';

const days = z.number().int().min(1).max(3650), many = z.number().int().min(0).max(1000);
/** Someone is in the group when every rule that is filled in fits. */
export const segmentRules = z.object({
  minOrders: many.optional(), maxOrders: many.optional(),
  places: z.array(z.string().max(100)).max(50).optional().describe('Destination slugs. Bought a plan for any of them'),
  boughtWithinDays: days.optional().describe('Last order is this recent'), quietForDays: days.optional().describe('Has bought, but not for this long'),
  joinedWithinDays: days.optional(),
}).refine((r) => r.minOrders === undefined || r.maxOrders === undefined || r.maxOrders >= r.minOrders, { path: ['maxOrders'], message: 'Use a number that is not below the first one' });
export type SegmentRules = z.infer<typeof segmentRules>;

const ago = (d: number) => new Date(Date.now() - d * 86_400_000);
/**
 * The accounts in a group, as SQL. Only orders that were paid and not refunded count, and top-ups count too.
 * Guests are left out: nobody has shown that the address is theirs, and they never agreed to offers.
 */
export function peopleIn(r: SegmentRules): Prisma.Sql {
  const test: Prisma.Sql[] = [Prisma.sql`c.status = 'active'`];
  if (r.minOrders !== undefined) test.push(Prisma.sql`COALESCE(o.n, 0) >= ${r.minOrders}`);
  if (r.maxOrders !== undefined) test.push(Prisma.sql`COALESCE(o.n, 0) <= ${r.maxOrders}`);
  if (r.boughtWithinDays) test.push(Prisma.sql`o.latest >= ${ago(r.boughtWithinDays)}`);
  if (r.quietForDays) test.push(Prisma.sql`o.latest < ${ago(r.quietForDays)}`);
  if (r.joinedWithinDays) test.push(Prisma.sql`c."createdAt" >= ${ago(r.joinedWithinDays)}`);
  if (r.places?.length) test.push(Prisma.sql`o.places && ${r.places}::text[]`);
  return Prisma.sql`
    SELECT c.id, c.name, c.email, c.marketing FROM customer c
    LEFT JOIN (SELECT o."customerId", count(DISTINCT o.id)::int AS n, max(o."createdAt") AS latest, array_agg(i."packageSnapshot"->'destination'->>'slug') AS places
      FROM customer_order o JOIN order_item i ON i."orderId" = o.id
      WHERE o."paymentStatus" IN ('paid', 'partially_refunded') AND o."customerId" IS NOT NULL GROUP BY 1) o ON o."customerId" = c.id
    WHERE ${Prisma.join(test, ' AND ')}`;
}
