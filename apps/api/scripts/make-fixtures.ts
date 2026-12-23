// Turns the prototype's sample data into the mock supplier's catalogue and the local seed.
// Run with `npm run fixtures -w @simrayu/api` after changing packages/mock-data.
import { writeFileSync } from 'node:fs';
import { coupons, destinations, devices, plans, rolePermissions } from '@simrayu/mock-data';

const usd = (cents: number) => (cents / 100).toFixed(2);
const save = (name: string, data: unknown) => writeFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), `${JSON.stringify(data, null, 1)}\n`);

const packages = plans.map((p) => ({
  id: p.sourceId, kind: 'sim', location: p.destination, title: p.name, operator: p.network, dataMb: p.dataGb === null ? null : p.dataGb * 1024, unlimited: p.dataGb === null,
  days: p.days, voiceMinutes: p.voiceMin, sms: p.sms, has5g: p.tech === '4G/5G', hotspot: p.hotspot, rechargeable: p.topUp, activation: p.activation, fairUse: p.fairUse,
  netCost: usd(p.costCents), retail: usd(p.floorCents), minimum: usd(p.floorCents), parents: [] as string[], slug: p.id, featured: !!p.featured,
}));
const topUps = packages.filter((p) => p.rechargeable && p.voiceMinutes === null).map((p) => ({
  ...p, id: `${p.id}-topup`, kind: 'topup', title: `${p.title} top-up`, slug: `${p.slug}-topup`, featured: false,
  parents: packages.filter((x) => x.location === p.location && x.rechargeable).map((x) => x.id),
}));
save('mock-supplier', { locations: destinations.map((d) => ({ id: d.slug, name: d.name, kind: d.kind })), packages: [...packages, ...topUps] });
save('seed', { destinations: destinations.map(({ base: _, ...d }) => d), devices, coupons, rolePermissions });
save('prototype-prices', Object.fromEntries(plans.map((p) => [p.id, p.price])));
