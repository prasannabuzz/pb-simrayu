// Turns the prototype's sample data into the mock supplier's catalogue and the local seed.
// Run with `npm run fixtures -w @simrayu/api` after changing packages/mock-data.
import { writeFileSync } from 'node:fs';
import { coupons, destinations, devices, plans as prototypePlans, rolePermissions, sellingPrice } from '@simrayu/mock-data';
import { faqs, policies, posts } from '../../../packages/storefront/src/content.ts';

const usd = (cents: number) => (cents / 100).toFixed(2);
const save = (name: string, data: unknown) => writeFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), `${JSON.stringify(data, null, 1)}\n`);

// Airalo sells most sizes in several lengths: 1, 3, 5, 10, 20, 50 GB and unlimited, for 3, 7, 15 or 30 days. The prototype has one length for each size,
// and its designs depend on that, so the other lengths are added here. Prices are invented. Not every place has every plan, as with a real supplier.
const MORE: [gb: number | null, days: number, factor: number, skip?: number][] = [
  [1, 3, 0.8], [3, 7, 1.8], [3, 30, 2.4], [5, 7, 2.5], [5, 15, 2.7], [10, 7, 4.2], [10, 15, 4.5], [20, 7, 6.8], [20, 15, 7.2],
  [50, 15, 13, 3], [50, 30, 14, 3], [null, 3, 3.8], [null, 15, 13.5, 2], [null, 30, 24, 2],
];
const more = destinations.flatMap((d, i) => {
  const like = (gb: number | null) => prototypePlans.find((p) => p.destination === d.slug && p.dataGb === gb && p.voiceMin === null)!;
  return MORE.filter(([, , , skip]) => !skip || i % skip !== skip - 1).map(([gb, days, factor]) => {
    const costCents = Math.round(d.base * factor), floorCents = Math.round(costCents * 1.3), id = `${d.slug}-${gb === null ? 'unlimited' : `${gb}gb`}-${days}d`;
    return { ...like(gb === 50 ? 20 : gb), id, sourceId: `mock-${id}`, name: `${d.name} ${gb === null ? 'Unlimited' : `${gb} GB`}`, dataGb: gb, days, costCents, floorCents, price: sellingPrice(costCents, floorCents), featured: false };
  });
});
const plans = [...prototypePlans, ...more];

const packages = plans.map((p) => ({
  id: p.sourceId, kind: 'sim', location: p.destination, title: p.name, operator: p.network, dataMb: p.dataGb === null ? null : p.dataGb * 1024, unlimited: p.dataGb === null,
  days: p.days, voiceMinutes: p.voiceMin, sms: p.sms, has5g: p.tech === '4G/5G', hotspot: p.hotspot, rechargeable: p.topUp, activation: p.activation, fairUse: p.fairUse,
  netCost: usd(p.costCents), retail: usd(p.floorCents), minimum: usd(p.floorCents), parents: [] as string[], slug: p.id, featured: !!p.featured,
}));
const topUps = packages.slice(0, prototypePlans.length).filter((p) => p.rechargeable && p.voiceMinutes === null).map((p) => ({
  ...p, id: `${p.id}-topup`, kind: 'topup', title: `${p.title} top-up`, slug: `${p.slug}-topup`, featured: false,
  parents: packages.filter((x) => x.location === p.location && x.rechargeable).map((x) => x.id),
}));
save('mock-supplier', { locations: destinations.map((d) => ({ id: d.slug, name: d.name, kind: d.kind })), packages: [...packages, ...topUps] });
save('seed', { destinations: destinations.map(({ base: _, ...d }) => d), devices, coupons, rolePermissions });
// The website's own words, so the CMS starts with what visitors already read. In a body, a blank line starts a paragraph and "## " starts a heading.
const sections = (s: readonly (readonly [string, string])[]) => s.map(([title, text]) => `## ${title}\n\n${text}`).join('\n\n');
// Written after the prototype, for things it did not have.
const added: Record<string, [string, string][]> = {
  privacy: [['Offers by email', 'We send offers only if you said yes. You can stop at any time, in your account or with the link in the email. We keep a record of when you agreed or stopped.'], ['Inviting a friend', 'If you use a friend’s code, we tell them that someone used it. We do not tell them who you are or what you bought.']],
  terms: [['Codes for friends', 'A friend’s code works once, on a first order. The person who shared it gets their discount after the order is delivered and the time for a refund has passed. We may switch off codes that are misused.']],
};
save('content', [
  { type: 'banner', slug: 'home', title: 'Your signal, wherever you land.', summary: 'Tell us your trip and we’ll find the eSIM. Pay in rupees, and keep your Nepali number.', body: ['places', 'stops', 'steps', 'promises', 'phone', 'reviews', 'questions'].join('\n') },
  ...posts.map((p) => ({ type: 'blog', slug: p.slug, title: p.title, summary: p.summary, body: p.body.join('\n\n') })),
  { type: 'page', slug: 'about', title: 'To keep every traveller connected, wherever they land.', summary: '', body: ['SIMrayu is a travel eSIM shop from Nepal. We help people leaving for work, study, family or a holiday get online without hunting for a SIM counter.', 'The name joins two ideas. SIM is what we sell. Rayu comes from rayo saag, the mustard greens found in kitchens across Nepal: fresh, hardy and part of everyday life. Its ending, ayu, means life.', 'That is why a leaf grows out of the signal bars in our logo.', '## How we work', 'We say what a plan does and what we can’t confirm. We show the full price before you pay. If we can’t deliver, you get your money back.'].join('\n\n') },
  { type: 'guide', slug: 'install', title: 'Install your eSIM', summary: 'Do this on Wi-Fi, ideally before you travel.', body: sections([['The code won’t scan', 'Show it on another screen, or enter the details by hand from your order page.'], ['It says “Activating” for a long time', 'Stay on Wi-Fi and wait a few minutes. Many eSIMs finish activating only when you reach the destination.'], ['There’s no internet after landing', 'Check that the eSIM is chosen for mobile data and its roaming is on. Then switch airplane mode on and off.'], ['It says the code was already used', 'Look in your SIM settings first, as it may already be installed. If it isn’t there, contact us.']]) },
  ...faqs.map((f, position) => ({ type: 'faq', slug: f.q.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), title: f.q, summary: '', body: f.a, position })),
  ...Object.entries(policies).map(([slug, p]) => ({ type: 'policy', slug, title: p.title, summary: p.intro, body: sections([...p.sections, ...(added[slug] ?? [])]), draft: true })),
]);
save('prototype-prices', Object.fromEntries(plans.map((p) => [p.id, p.price])));
