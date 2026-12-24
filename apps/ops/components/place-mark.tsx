import { Flag } from '@simrayu/kit/portal';
/** The flag, or the number of countries for a wider plan, as on the website. */
export const PlaceMark = ({ d }: { d: { iso2: string | null; _count: { covers: number } } }) => d.iso2 ? <Flag code={d.iso2} size={24} /> : <span aria-hidden className="grid h-4.5 w-6 shrink-0 place-items-center rounded-[4px] bg-pine text-[11px] font-bold text-white">{d._count.covers}</span>;
