import { readFileSync } from 'node:fs';
import type { INestApplicationContext } from '@nestjs/common';
import { Catalogue } from './catalogue/catalogue.service.ts';
import { CatalogueSync } from './catalogue/sync.service.ts';
import { Db } from './db/db.service.ts';
import { hashPassword } from './identity/passwords.ts';
import { DEFAULT_ROLES } from './identity/permissions.ts';
import { Jobs } from './jobs/jobs.service.ts';
import { Settings } from './platform-settings.ts';
import { Pricing } from './pricing/pricing.service.ts';

interface Seed {
  destinations: { slug: string; name: string; kind: 'country' | 'region' | 'global'; code?: string; note: string; popular?: number; tags?: string[]; covers?: string[] }[];
  devices: { brand: string; model: string; support: string; note?: string }[];
  coupons: { code: string; percent: number; status: string; limit: number; ends: string }[];
}
/** Local sign-ins. They exist only on a developer's computer: the seed refuses to run anywhere else. */
export const LOCAL_PASSWORD = 'local-only-password';
export const LOCAL_STAFF = [
  { email: 'admin@example.com', name: 'Demo Administrator', role: 'Super Administrator' }, { email: 'operations@example.com', name: 'Demo Operations Manager', role: 'Operations Manager' },
  { email: 'finance@example.com', name: 'Demo Finance Manager', role: 'Finance Manager' }, { email: 'finance.staff@example.com', name: 'Demo Finance Staff', role: 'Finance Staff' },
  { email: 'support@example.com', name: 'Demo Support', role: 'Customer Support' }, { email: 'content@example.com', name: 'Demo Content Manager', role: 'Content Manager' }, { email: 'marketing@example.com', name: 'Demo Marketing Manager', role: 'Marketing Manager' },
];

/** Fills an empty database with the prototype's sample data. Safe to run again. */
export async function seed(app: INestApplicationContext) {
  const db = app.get(Db), jobs = app.get(Jobs), settings = app.get(Settings);
  const data: Seed = JSON.parse(readFileSync(new URL('../fixtures/seed.json', import.meta.url), 'utf8'));

  for (const [name, permissions] of Object.entries(DEFAULT_ROLES)) await db.role.upsert({ where: { name }, create: { name, permissions }, update: {} });
  const passwordHash = await hashPassword(LOCAL_PASSWORD);
  for (const { email, name, role } of LOCAL_STAFF) await db.staffUser.upsert({ where: { email }, create: { email, name, passwordHash, roles: { connect: { name: role } } }, update: {} });

  for (const d of data.destinations) await db.destination.upsert({ where: { slug: d.slug }, create: { slug: d.slug, name: d.name, kind: d.kind, iso2: d.code, note: d.note, popular: d.popular, tags: d.tags ?? [] }, update: {} });
  for (const d of data.destinations.filter((x) => x.covers)) await db.destination.update({ where: { slug: d.slug }, data: { covers: { connect: d.covers!.map((iso2) => ({ iso2 })) } } });
  await db.deviceModel.createMany({ data: data.devices, skipDuplicates: true });
  await db.coupon.createMany({ data: data.coupons.map((c) => ({ code: c.code, percent: c.percent, maxUses: c.limit, active: c.status !== 'Ended', startsAt: new Date(c.status === 'Scheduled' ? '2027-02-01' : '2026-01-01'), endsAt: new Date(c.ends), destinations: c.code === 'GULF5' ? ['united-arab-emirates', 'qatar', 'saudi-arabia', 'kuwait', 'gulf'] : [] })), skipDuplicates: true });

  await db.$transaction(async (tx) => {
    await settings.set(tx, 'payment_methods', { mock: true, bank_transfer: true });
    await settings.set(tx, 'bank_account', { bank: 'Sample Bank (mock)', name: 'SIMrayu sample account', number: '0000000000', branch: 'Sample branch', hours: 'Sunday to Friday, 10:00 to 17:00' });
  });
  if (!(await db.pricingRule.count({ where: { scope: 'global', active: true } }))) await db.pricingRule.create({ data: { scope: 'global', markupPercent: 40 } });
  if (!(await db.exchangeRate.count())) await app.get(Pricing).fetchRate();

  // The same steps staff would take: sync the supplier, match its locations, add its packages.
  await app.get(CatalogueSync).run('mock');
  const places = new Map((await db.destination.findMany()).map((d) => [d.slug, d.id]));
  for (const l of await db.supplierLocation.findMany({ where: { destinationId: null } })) await db.supplierLocation.update({ where: { id: l.id }, data: { destinationId: places.get(l.externalId) } });
  const fresh = await db.supplierPackage.findMany({ where: { sources: { none: {} } }, select: { id: true } });
  await db.$transaction((tx) => app.get(Catalogue).importPackages(tx, jobs, fresh.map((p) => p.id), { visible: true, slug: (id) => id.replace(/^mock-/, ''), featured: (raw) => (raw as { featured: boolean }).featured }), { timeout: 60_000 });
  await app.get(Pricing).recalculate('First prices');

  const post = (type: 'blog' | 'page' | 'guide' | 'policy', slug: string, title: string, summary: string, body: string, status: 'published' | 'draft') => db.contentEntry.upsert({ where: { type_slug: { type, slug } }, create: { type, slug, revisions: { create: { number: 1, title, summary, body, status, author: 'Demo Content Manager', publishedAt: status === 'published' ? new Date() : null } } }, update: {} });
  await post('blog', 'install-before-you-fly', 'Install your eSIM before you fly', 'Ten quiet minutes on home Wi-Fi beat ten rushed ones at arrivals.', 'Your phone needs an internet connection to add an eSIM. Home Wi-Fi is the easiest place to do it.\n\nOpen the order page and scan the code.', 'published');
  await post('blog', 'how-much-data', 'How much data does a week away need?', 'Maps and messages use very little. Video uses nearly all of it.', 'Messages, maps and email are light.\n\nVideo is what empties a plan.', 'published');
  await post('page', 'about', 'About SIMrayu', 'Who we are and where the name comes from.', 'SIMrayu is a travel eSIM shop from Nepal.', 'published');
  await post('guide', 'install', 'Install guide', 'Steps for iPhone and Android.', 'Do this on Wi-Fi, ideally before you travel.', 'published');
  await post('policy', 'refunds', 'Refund policy', 'When you get your money back.', 'Draft layout. A lawyer must approve this before launch.', 'draft');
  await post('policy', 'privacy', 'Privacy policy', 'What we collect, why, and who sees it.', 'Draft layout. A lawyer must approve this before launch.', 'draft');
}
