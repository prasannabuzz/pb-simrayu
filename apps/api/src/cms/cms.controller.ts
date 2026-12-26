import { Controller, Get, Header, HttpCode, Inject, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { badRequest, conflict, isUniqueViolation, notFound } from '../common/errors.ts';
import { Listed, Words } from '../answers.ts';
import { Id, text, ZAnswer, ZBody, ZQuery } from '../common/zod.ts';
import { Db, type Tx } from '../db/db.service.ts';
import type { ContentRevision } from '../generated/prisma/client.ts';
import { ContentType, RevisionStatus } from '../generated/prisma/enums.ts';
import { Audit } from '../identity/audit.service.ts';
import { CurrentStaff, Public, Staff, type StaffMember } from '../identity/auth.ts';
import { Jobs } from '../jobs/jobs.service.ts';

const type = z.enum(ContentType);
// Only banners use these two. The phone app shows them, and opens the link inside itself.
const picture = z.string().trim().max(500).regex(/^(https:\/\/[^\s"'<>]+)?$/, 'Use an address that starts with https://').default('');
const link = z.string().trim().max(200).regex(/^(\/[a-z0-9/-]*)?$/, 'Use a page of the website, such as /destinations/japan').refine((v) => !v.startsWith('//'), 'Use a page of the website, such as /destinations/japan').default('');
const fields = z.object({ title: text(200, 'Add a title'), summary: z.string().trim().max(500).default(''), body: z.string().max(100_000).default(''), seoTitle: z.string().trim().max(200).default(''), seoText: z.string().trim().max(400).default(''), picture, link, note: z.string().trim().max(300).default('') });
const create = fields.extend({ type, slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use small letters, numbers and hyphens').max(100) });
const list = z.object({ type: type.optional(), status: z.enum(RevisionStatus).optional() });
const approval = z.object({ approvedBy: z.string().trim().max(200).default('').describe('Policies only: the lawyer who approved this text') });
const when = approval.extend({ publishAt: z.coerce.date() });
const order = z.object({ ids: z.array(z.uuid()).min(1).max(200) });
const place = z.object({ note: text(300, 'Add a short description'), seoTitle: z.string().trim().max(200), seoText: z.string().trim().max(400) });

const live = (r: ContentRevision, slug: string) => ({ slug, title: r.title, summary: r.summary, body: r.body, seoTitle: r.seoTitle || r.title, seoText: r.seoText || r.summary, picture: r.picture, link: r.link, publishedAt: r.publishedAt });

/** What the website reads. Drafts are never here. */
@ApiTags('Content')
@Public()
@Controller('content')
export class ContentController {
  constructor(@Inject(Db) private readonly db: Db) {}
  @ZAnswer([Listed]) @Header('cache-control', 'public, max-age=60') @Get(':type')
  async list(@Param('type') t: string) {
    const kind = type.safeParse(t);
    if (!kind.success) throw notFound('Content');
    const rows = await this.db.contentRevision.findMany({ where: { status: 'published', entry: { type: kind.data } }, include: { entry: true }, orderBy: [{ entry: { position: 'asc' } }, { publishedAt: 'desc' }], take: 200 });
    return rows.map((r) => { const { body, ...rest } = live(r, r.entry.slug); return kind.data === 'faq' ? { ...rest, body } : rest; });
  }
  @ZAnswer(Words) @Header('cache-control', 'public, max-age=60') @Get(':type/:slug')
  async one(@Param('type') t: string, @Param('slug') slug: string) {
    const kind = type.safeParse(t);
    const r = kind.success ? await this.db.contentRevision.findFirst({ where: { status: 'published', entry: { type: kind.data, slug } } }) : null;
    if (!r) throw notFound('Content');
    return live(r, slug);
  }
}

/**
 * Every save is a new revision, so nothing is ever lost and any version can come back.
 * Changing a published page leaves the live version alone until the new one is published.
 * This controller has no access to orders, payments or suppliers.
 */
@ApiTags('CMS')
@Controller('cms')
export class CmsController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Audit) private readonly audit: Audit) {
    jobs.on('content.publish', (p) => this.publishScheduled(p.revisionId));
  }

  @Staff('content.view') @Get('entries')
  async list(@ZQuery(list) q: z.infer<typeof list>) {
    const rows = await this.db.contentEntry.findMany({ where: { type: q.type }, include: { revisions: { omit: { body: true }, orderBy: { number: 'desc' } } } });
    return rows.map((e) => { const latest = e.revisions[0]!; return { id: e.id, type: e.type, slug: e.slug, position: e.position, title: latest.title, summary: latest.summary, seoTitle: latest.seoTitle, seoText: latest.seoText, version: latest.number, revisionId: latest.id, status: latest.status, publishAt: latest.publishAt, live: e.revisions.some((r) => r.status === 'published'), updatedAt: latest.createdAt, author: latest.author }; })
      .filter((e) => !q.status || e.status === q.status).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }
  @Staff('content.view') @Get('entries/:id')
  one(@Id() id: string) { return this.db.contentEntry.findUniqueOrThrow({ where: { id }, include: { revisions: { orderBy: { number: 'desc' } } } }); }

  @Staff('content.edit') @Post('entries')
  async create(@CurrentStaff() by: StaffMember, @ZBody(create) { type, slug, ...b }: z.infer<typeof create>) {
    // A new question goes after the others.
    const position = type === 'faq' ? ((await this.db.contentEntry.aggregate({ where: { type }, _max: { position: true } }))._max.position ?? -1) + 1 : 0;
    try { return await this.db.contentEntry.create({ data: { type, slug, position, revisions: { create: { ...b, number: 1, author: by.name, staffId: by.id } } }, include: { revisions: true } }); }
    catch (e) { throw isUniqueViolation(e) ? conflict('slug_taken', 'Something already uses that address') : e; }
  }
  @ApiOperation({ summary: 'Save. Always adds a revision and never touches the live version' })
  @Staff('content.edit') @Post('entries/:id/revisions')
  save(@Id() entryId: string, @CurrentStaff() by: StaffMember, @ZBody(fields) b: z.infer<typeof fields>) {
    return this.db.$transaction(async (tx) => {
      const last = await this.latest(tx, entryId);
      // A newer draft replaces older unpublished work, including anything scheduled.
      await tx.contentRevision.updateMany({ where: { entryId, status: { in: ['draft', 'in_review', 'scheduled'] } }, data: { status: 'superseded' } });
      return tx.contentRevision.create({ data: { ...b, entryId, number: last.number + 1, author: by.name, staffId: by.id } });
    });
  }
  @Staff('content.edit') @HttpCode(200) @Post('revisions/:id/submit') submit(@Id() id: string, @CurrentStaff() by: StaffMember) { return this.move(by, id, ['draft'], 'in_review'); }
  @ApiOperation({ summary: 'Send back to draft. Also cancels a schedule' })
  @Staff('content.edit') @HttpCode(200) @Post('revisions/:id/return')
  async sendBack(@Id() id: string, @CurrentStaff() by: StaffMember) { return this.move(by, id, ['in_review', 'scheduled'], 'draft', { publishAt: null }); }

  @Staff('content.publish') @HttpCode(200) @Post('revisions/:id/publish')
  publish(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(approval) b: z.infer<typeof approval>) { return this.db.$transaction(async (tx) => { await this.approved(tx, id, b.approvedBy); return this.makeLive(tx, id, ['draft', 'in_review', 'scheduled'], by); }); }
  @Staff('content.publish') @HttpCode(200) @Post('revisions/:id/schedule')
  async schedule(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(when) b: z.infer<typeof when>) {
    if (b.publishAt <= new Date()) throw badRequest('in_the_past', 'Choose a time in the future', { publishAt: 'Choose a time in the future' });
    await this.approved(this.db, id, b.approvedBy);
    return this.move(by, id, ['draft', 'in_review', 'scheduled'], 'scheduled', { publishAt: b.publishAt });
  }
  @Staff('content.publish') @HttpCode(204) @Post('entries/:id/unpublish')
  async unpublish(@Id() entryId: string, @CurrentStaff() by: StaffMember) {
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.contentRevision.updateMany({ where: { entryId, status: 'published' }, data: { status: 'unpublished' } });
      if (!count) throw conflict('not_live', 'This is not published');
      await this.audit.write(tx, by, 'content.unpublished', 'content', entryId);
    });
  }
  @ApiOperation({ summary: 'Bring an old version back as a new draft' })
  @Staff('content.edit') @Post('revisions/:id/restore')
  async restore(@Id() id: string, @CurrentStaff() by: StaffMember) {
    const { title, summary, body, seoTitle, seoText, picture, link, entryId, number } = await this.db.contentRevision.findUniqueOrThrow({ where: { id } });
    return this.save(entryId, by, { title, summary, body, seoTitle, seoText, picture, link, note: `Restored from version ${number}` });
  }

  @ApiOperation({ summary: 'The order of questions on the website. Takes effect at once' })
  @Staff('content.publish') @HttpCode(204) @Post('faqs/order')
  async orderFaqs(@CurrentStaff() by: StaffMember, @ZBody(order) b: z.infer<typeof order>) {
    await this.db.$transaction(async (tx) => {
      for (const [position, id] of b.ids.entries()) if (!(await tx.contentEntry.updateMany({ where: { id, type: 'faq' }, data: { position } })).count) throw notFound('Question');
      await this.audit.write(tx, by, 'content.reordered', 'content', 'faq');
    });
  }

  @ApiOperation({ summary: 'The words on each destination page' })
  @Staff('content.view') @Get('destinations')
  places() { return this.db.destination.findMany({ select: { id: true, slug: true, name: true, kind: true, iso2: true, visible: true, note: true, seoTitle: true, seoText: true }, orderBy: { name: 'asc' } }); }
  @ApiOperation({ summary: 'Change those words. Takes effect at once' })
  @Staff('content.publish') @Patch('destinations/:id')
  editPlace(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(place) b: z.infer<typeof place>) {
    return this.db.$transaction(async (tx) => {
      const { note, seoTitle, seoText } = await tx.destination.findUniqueOrThrow({ where: { id } });
      await tx.destination.update({ where: { id }, data: b });
      await this.audit.write(tx, by, 'destination.words_changed', 'destination', id, { note, seoTitle, seoText }, b);
      return { id, ...b };
    });
  }

  /** A policy goes live only with the name of the lawyer who approved that exact version. */
  private async approved(tx: Tx, id: string, approvedBy: string) {
    const r = await tx.contentRevision.findUniqueOrThrow({ where: { id }, include: { entry: true } });
    if (r.entry.type !== 'policy') return;
    if (approvedBy.length < 3) throw badRequest('approval_needed', 'Write which lawyer approved this text', { approvedBy: 'Write which lawyer approved this text' });
    await tx.contentRevision.update({ where: { id }, data: { approvedBy } });
  }
  /** Locks the entry, so two people saving at once get two revisions in order. */
  private async latest(tx: Tx, entryId: string) {
    await tx.$queryRaw`SELECT id FROM content_entry WHERE id = ${entryId}::uuid FOR UPDATE`;
    return tx.contentRevision.findFirstOrThrow({ where: { entryId }, orderBy: { number: 'desc' } });
  }
  private move(by: StaffMember, id: string, from: RevisionStatus[], to: RevisionStatus, data: { publishAt?: Date | null } = {}) {
    return this.db.$transaction(async (tx) => {
      const before = await tx.contentRevision.findUniqueOrThrow({ where: { id } });
      const { count } = await tx.contentRevision.updateMany({ where: { id, status: { in: from } }, data: { ...data, status: to } });
      if (!count) throw conflict('wrong_state', `This version is ${before.status.replace('_', ' ')}`);
      if (data.publishAt) await this.jobs.add(tx, 'content.publish', { revisionId: id }, { at: data.publishAt });
      await this.audit.write(tx, by, `content.${to}`, 'content', before.entryId, { status: before.status }, { revision: before.number, ...data });
      return tx.contentRevision.findUniqueOrThrow({ where: { id } });
    });
  }
  private async makeLive(tx: Tx, id: string, from: RevisionStatus[], by: StaffMember | 'system') {
    const r = await tx.contentRevision.findUniqueOrThrow({ where: { id } });
    await this.latest(tx, r.entryId);
    await tx.contentRevision.updateMany({ where: { entryId: r.entryId, status: 'published' }, data: { status: 'superseded' } });
    const { count } = await tx.contentRevision.updateMany({ where: { id, status: { in: from } }, data: { status: 'published', publishedAt: new Date(), publishAt: null } });
    if (!count) throw conflict('wrong_state', 'This version cannot be published now');
    await this.audit.write(tx, by, 'content.published', 'content', r.entryId, null, { revision: r.number, ...(r.approvedBy && { approvedBy: r.approvedBy }) });
    return tx.contentRevision.findUniqueOrThrow({ where: { id } });
  }
  /** Does nothing if the schedule was cancelled, moved or replaced. */
  private async publishScheduled(id: string) {
    const r = await this.db.contentRevision.findUniqueOrThrow({ where: { id } });
    if (r.status !== 'scheduled' || !r.publishAt || r.publishAt > new Date()) return;
    await this.db.$transaction((tx) => this.makeLive(tx, id, ['scheduled'], 'system'));
  }
}
