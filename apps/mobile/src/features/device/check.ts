import type { Device } from '@simrayu/shop';

const plain = (x: string) => x.trim().toLowerCase();
/** Finds a phone by the name it gives itself. "iPhone 15 Pro" also matches the "iPhone 15" line, but "iPhone XS" never matches "iPhone X". */
export function findPhone(list: Device[], name: string | null | undefined): Device | undefined {
  if (!name) return undefined;
  const n = plain(name);
  return [...list].sort((a, b) => b.model.length - a.model.length).find((d) => { const m = plain(d.model); return n === m || n.startsWith(`${m} `); });
}
export const searchPhones = (list: Device[], q: string) => { const t = plain(q); return t ? list.filter((d) => plain(`${d.brand} ${d.model}`).includes(t)).slice(0, 6) : []; };
/** Some iPhones sold in China, Hong Kong and Macao have no eSIM, so a yes becomes "check". */
export const answerFor = (d: Device, bought: string): Device['support'] => (d.support === 'yes' && d.brand === 'Apple' && bought === 'cn' ? 'check' : d.support);
