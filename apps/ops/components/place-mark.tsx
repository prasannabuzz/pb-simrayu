import { Flag } from '@simrayu/kit/portal';
import type { Destination } from '@simrayu/mock-data';
/** The flag, or the number of countries for a wider plan, as on the website. */
export const PlaceMark = ({ d }: { d: Destination }) => d.code ? <Flag code={d.code} size={24} /> : <span aria-hidden className="grid h-4.5 w-6 shrink-0 place-items-center rounded-[4px] bg-pine text-[11px] font-bold text-white">{d.covers!.length}</span>;
