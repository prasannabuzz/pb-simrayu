import { Controller, Delete, Get, Header, HttpCode, Inject, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { conflict, isUniqueViolation } from '../common/errors.ts';
import { RateLimit } from '../common/rate-limit.ts';
import * as A from '../answers.ts';
import { Id, page, paged, text, ZAnswer, ZBody, ZQuery } from '../common/zod.ts';
import { CONFIG, type Config } from '../config.ts';
import { Db } from '../db/db.service.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import { Audit } from '../identity/audit.service.ts';
import { CurrentCustomer, CurrentStaff, CustomerOnly, Public, type SignedInCustomer, Staff, type StaffMember } from '../identity/auth.ts';
import { Settings, SETTINGS } from '../platform-settings.ts';
import { stopToken } from './consent.ts';
import { Referrals } from './referrals.service.ts';
import { peopleIn, segmentRules, type SegmentRules } from './segments.ts';

const segment = z.object({ name: text(80, 'Give the group a name'), rules: segmentRules });
const people = page.extend({ search: z.string().trim().max(100).optional() });
const switchCode = z.object({ active: z.boolean(), note: text(300, 'Give a reason') });
interface Person { id: string; name: string; email: string }

@ApiTags('Friend codes')
@Controller('referrals')
export class FriendsController {
  constructor(@Inject(Referrals) private readonly referrals: Referrals) {}
  @ApiOperation({ summary: 'My code for friends, how many used it, and the discounts I earned' })
  @ZAnswer(A.Friends) @CustomerOnly() @Header('cache-control', 'no-store') @Get('mine') mine(@CurrentCustomer() c: SignedInCustomer) { return this.referrals.mine(c.id); }
  @ApiOperation({ summary: 'Get a code to share. Asking again returns the same one' })
  @ZAnswer(A.Friends) @CustomerOnly() @RateLimit(20, 900) @HttpCode(200) @Post('mine') start(@CurrentCustomer() c: SignedInCustomer) { return this.referrals.start(c.id); }
  @ApiOperation({ summary: 'Does this friend’s code work, and how much does it take off? Never says whose it is' })
  @ZAnswer(A.FriendCode) @Public() @RateLimit(30, 900) @Get(':code') look(@Param('code') code: string) { return this.referrals.look(code.slice(0, 40)); }
}

@ApiTags('Operations: marketing')
@Controller('ops')
export class OpsMarketingController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Audit) private readonly audit: Audit, @Inject(Settings) private readonly settings: Settings, @Inject(Referrals) private readonly referrals: Referrals, @Inject(CONFIG) private readonly config: Config) {}

  // ── Customer groups ──
  private async size(rules: SegmentRules) {
    const [n] = await this.db.$queryRaw<{ people: number; reachable: number }[]>`SELECT count(*)::int AS people, count(*) FILTER (WHERE marketing)::int AS reachable FROM (${peopleIn(rules)}) p`;
    return n!;
  }
  @ApiOperation({ summary: 'Saved groups, with how many people are in each now and how many agreed to offers' })
  @Staff('segments.edit') @Get('segments')
  async segments() { return Promise.all((await this.db.customerSegment.findMany({ orderBy: { name: 'asc' } })).map(async (s) => ({ ...s, ...(await this.size(segmentRules.parse(s.rules))) }))); }
  @ApiOperation({ summary: 'How many people would fit. Saves nothing' })
  @Staff('segments.edit') @HttpCode(200) @Post('segments/count') count(@ZBody(segmentRules) b: SegmentRules) { return this.size(b); }
  @Staff('segments.edit') @Post('segments')
  add(@CurrentStaff() by: StaffMember, @ZBody(segment) b: z.infer<typeof segment>) {
    return this.named(this.db.$transaction(async (tx) => { const s = await tx.customerSegment.create({ data: { ...b, createdBy: by.name } }); await this.audit.write(tx, by, 'segment.created', 'segment', s.id, null, b); return s; }));
  }
  @Staff('segments.edit') @Put('segments/:id')
  edit(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(segment) b: z.infer<typeof segment>) {
    return this.named(this.db.$transaction(async (tx) => { const { name, rules } = await tx.customerSegment.findUniqueOrThrow({ where: { id } }), s = await tx.customerSegment.update({ where: { id }, data: b }); await this.audit.write(tx, by, 'segment.changed', 'segment', id, { name, rules }, b); return s; }));
  }
  @Staff('segments.edit') @HttpCode(204) @Delete('segments/:id')
  async remove(@Id() id: string, @CurrentStaff() by: StaffMember) {
    await this.db.$transaction(async (tx) => { const { name, rules } = await tx.customerSegment.delete({ where: { id } }); await this.audit.write(tx, by, 'segment.removed', 'segment', id, { name, rules }); });
  }
  private async named<T>(work: Promise<T>) { try { return await work; } catch (e) { throw isUniqueViolation(e) ? conflict('name_taken', 'There is already a group with that name') : e; } }

  @ApiOperation({ summary: 'Names and addresses, only of people who agreed to offers. Each comes with a link that stops the emails. The download is recorded' })
  @Staff('segments.export') @Header('cache-control', 'no-store') @HttpCode(200) @Post('segments/:id/export')
  async export(@Id() id: string, @CurrentStaff() by: StaffMember) {
    const s = await this.db.customerSegment.findUniqueOrThrow({ where: { id } });
    const list = await this.db.$queryRaw<Person[]>`SELECT id, name, email FROM (${peopleIn(segmentRules.parse(s.rules))}) p WHERE marketing ORDER BY email`;
    await this.audit.write(this.db, by, 'segment.exported', 'segment', id, null, { name: s.name, people: list.length });
    return { name: s.name, people: list.map((p) => ({ name: p.name, email: p.email, stop: `${this.config.origins.web}/stop-emails#t=${stopToken(this.config.encryptionKey, p.id)}` })) };
  }

  // ── Friend codes ──
  @Staff('promotions.edit') @Get('referrals')
  async overview() {
    const reward = { kind: 'reward' }, [settings, codes, friends, given, used, saved] = await Promise.all([
      this.settings.get('referrals'), this.db.coupon.count({ where: { kind: 'referral' } }), this.db.couponRedemption.count({ where: { status: 'used', coupon: { kind: 'referral' } } }), this.db.coupon.count({ where: reward }), this.db.couponRedemption.count({ where: { status: 'used', coupon: reward } }),
      this.db.customerOrder.groupBy({ by: ['currency'], where: { redemption: { status: 'used', coupon: { kind: { in: ['referral', 'reward'] } } } }, _sum: { discountMinor: true } }),
    ]);
    return { settings, codes, friends, given, used, discounts: saved.map((d) => ({ currency: d.currency, amountMinor: d._sum.discountMinor ?? 0 })) };
  }
  @ApiOperation({ summary: 'Switch friend codes on or off, and set both discounts. A new friend discount counts for every code' })
  @Staff('promotions.edit') @Put('referrals/settings')
  change(@CurrentStaff() by: StaffMember, @ZBody(SETTINGS.referrals) b: z.output<typeof SETTINGS.referrals>) { return this.referrals.change(by, b); }
  @ApiOperation({ summary: 'Customers with a code, the busiest first. Email addresses appear only for roles that may see customers' })
  @Staff('promotions.edit') @Get('referrals/codes')
  async codes(@CurrentStaff() by: StaffMember, @ZQuery(people) q: z.infer<typeof people>) {
    const seesPeople = by.permissions.has('customers.view'), like = { contains: q.search, mode: 'insensitive' as const };
    const where: Prisma.CouponWhereInput = { kind: 'referral', ownerId: { not: null }, ...(q.search && { OR: [{ code: like }, { owner: { name: like } }, ...(seesPeople ? [{ owner: { email: like } }] : [])] }) };
    const [rows, total] = await Promise.all([
      this.db.coupon.findMany({ where, select: { id: true, code: true, active: true, startsAt: true, owner: { select: { name: true, email: true, _count: { select: { coupons: { where: { kind: 'reward' } } } } } }, _count: { select: { redemptions: { where: { status: 'used' } } } } }, orderBy: [{ redemptions: { _count: 'desc' } }, { startsAt: 'desc' }], ...paged(q) }),
      this.db.coupon.count({ where }),
    ]);
    return { items: rows.map((r) => ({ id: r.id, code: r.code, active: r.active, since: r.startsAt, name: r.owner!.name, ...(seesPeople && { email: r.owner!.email }), friends: r._count.redemptions, rewards: r.owner!._count.coupons })), total };
  }
  @ApiOperation({ summary: 'Switch one customer’s code off, for example after misuse. It also earns nothing more' })
  @Staff('promotions.edit') @HttpCode(204) @Patch('referrals/codes/:id')
  async switchCode(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(switchCode) b: z.infer<typeof switchCode>) { await this.referrals.switchCode(by, id, b.active, b.note); }
}
