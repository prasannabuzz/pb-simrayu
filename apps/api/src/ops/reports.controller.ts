import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { badRequest } from '../common/errors.ts';
import { ZQuery } from '../common/zod.ts';
import { Db } from '../db/db.service.ts';
import { CurrentStaff, Staff, type StaffMember } from '../identity/auth.ts';

const DAY = 86_400_000;
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date such as 2026-12-24').refine((d) => !Number.isNaN(Date.parse(d)), 'That date does not exist');
const period = z.object({ from: day, to: day.describe('Included'), currency: z.enum(['NPR', 'USD']).default('NPR') });
/** Days start at midnight in Nepal, whatever the server's clock says. */
const midnight = (d: string) => new Date(`${d}T00:00:00+05:45`);
interface Row { day: string; method: string; place: string; plan: string; environment: string; orders: number; receivedMinor: number; feesMinor: number; discountMinor: number; costMinor: number }
type Total = { name: string; orders: number; receivedMinor: number };

@ApiTags('Operations: reports')
@Controller('ops/reports')
export class ReportsController {
  constructor(@Inject(Db) private readonly db: Db) {}

  @ApiOperation({ summary: 'Sales for a period, by the day the money arrived. Costs appear only for roles that may see them' })
  @Staff('finance.view') @Get('sales')
  async sales(@CurrentStaff() by: StaffMember, @ZQuery(period) q: z.infer<typeof period>) {
    const from = midnight(q.from), to = new Date(midnight(q.to).getTime() + DAY), days = Math.round((to.getTime() - from.getTime()) / DAY);
    if (days < 1 || days > 366) throw badRequest('bad_period', 'Choose a period of up to one year', { to: 'Choose a period of up to one year' });
    // An order has one item. The supplier is paid only for eSIMs it delivered. USD costs become rupees at the rate the order was priced with.
    const rows = await this.db.$queryRaw<Row[]>`
      SELECT to_char(p."paidAt" AT TIME ZONE 'Asia/Kathmandu', 'YYYY-MM-DD') AS day, p.gateway AS method, i."packageSnapshot"->'destination'->>'name' AS place, i."packageSnapshot"->>'title' AS plan, o.environment::text AS environment,
        count(*)::int AS orders, sum(p."receivedMinor")::float8 AS "receivedMinor", sum(p."gatewayFeeMinor")::float8 AS "feesMinor", sum(o."discountMinor")::float8 AS "discountMinor",
        sum(CASE WHEN o."fulfilmentStatus" = 'fulfilled' THEN round(i."costSnapshot" * i.quantity * 100 * CASE WHEN o.currency = 'NPR' THEN o."fxRateSnapshot" ELSE 1 END) ELSE 0 END)::float8 AS "costMinor"
      FROM payment p JOIN customer_order o ON o.id = p."orderId" JOIN order_item i ON i."orderId" = o.id
      WHERE p.status = 'paid' AND p."paidAt" >= ${from} AND p."paidAt" < ${to} AND p.currency::text = ${q.currency}
      GROUP BY 1, 2, 3, 4, 5`;
    const refunds = await this.db.refund.aggregate({ where: { status: 'completed', completedAt: { gte: from, lt: to }, currency: q.currency, payment: { status: 'paid' } }, _sum: { amountMinor: true }, _count: true });
    const sum = (k: 'orders' | 'receivedMinor' | 'feesMinor' | 'discountMinor' | 'costMinor') => rows.reduce((a, r) => a + r[k], 0);
    const receivedMinor = sum('receivedMinor'), feesMinor = sum('feesMinor'), refundedMinor = refunds._sum.amountMinor ?? 0, costMinor = sum('costMinor');
    const group = (k: 'method' | 'place' | 'plan' | 'day') => {
      const out = new Map<string, Total>();
      for (const r of rows) { const t = out.get(r[k]) ?? { name: r[k], orders: 0, receivedMinor: 0 }; t.orders += r.orders; t.receivedMinor += r.receivedMinor; out.set(r[k], t); }
      return out;
    };
    const byDay = group('day'), top = (k: 'method' | 'place' | 'plan') => [...group(k).values()].sort((a, b) => b.receivedMinor - a.receivedMinor).slice(0, 50);
    return {
      ...q, orders: sum('orders'), receivedMinor, feesMinor, discountMinor: sum('discountMinor'), refunds: refunds._count, refundedMinor,
      testOrders: rows.filter((r) => r.environment !== 'production').reduce((a, r) => a + r.orders, 0),
      ...(by.permissions.has('costs.view') && { costMinor, leftMinor: receivedMinor - feesMinor - refundedMinor - costMinor }),
      days: Array.from({ length: days }, (_, i) => { const d = new Date(Date.parse(q.from) + i * DAY).toISOString().slice(0, 10), t = byDay.get(d); return { day: d, orders: t?.orders ?? 0, receivedMinor: t?.receivedMinor ?? 0 }; }),
      places: top('place'), plans: top('plan'), methods: top('method'),
    };
  }
}
