'use client';
import { destinations, fromPrice } from '@simrayu/mock-data';
import type { Option } from '@simrayu/kit';
import { PlaceMark } from './bits';
import { useStore } from '@/lib/store';
export { Select, Word } from '@simrayu/kit';

/** Every place with its flag and lowest price, countries first. */
export function usePlaceOptions(): Option[] {
  const { money } = useStore();
  return [...destinations].sort((a, b) => Number(a.kind !== 'country') - Number(b.kind !== 'country') || a.name.localeCompare(b.name)).map((d) => ({ value: d.slug, label: d.name, group: d.kind === 'country' ? 'Countries' : 'More than one country', mark: <PlaceMark d={d} size={26} />, note: `from ${money(fromPrice(d.slug))}` }));
}
