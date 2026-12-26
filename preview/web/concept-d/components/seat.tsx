import type { ReactNode } from 'react';
import { PlaneWindow } from './window';
/** Checkout, order and similar pages: the view on one side, the work on the other. On phones the window sits beside the title. */
export function Seat({ codes, open, title, sub, caption, children }: { codes: string[]; open: number; title: ReactNode; sub?: ReactNode; caption: string; children: ReactNode }) {
  return (
    <div className="bg-mint"><div className="mx-auto grid max-w-[1160px] items-start gap-x-14 px-4 pt-7 pb-16 sm:px-8 lg:grid-cols-[360px_1fr] lg:pt-12 lg:pb-24">
      <div className="hidden lg:sticky lg:top-28 lg:block"><PlaneWindow codes={codes} open={open} eager /><p className="mt-4 text-center text-pine">{caption}</p></div>
      <div><div className="mb-7 flex items-center gap-5"><div className="w-24 shrink-0 lg:hidden" aria-hidden><PlaneWindow codes={codes} open={open} small eager /></div><div role="status"><h1 className="text-4xl leading-[1.02] sm:text-6xl">{title}</h1>{sub && <p className="mt-3 text-lg text-pine max-lg:hidden">{sub}</p>}</div></div>{sub && <p className="-mt-2 mb-6 text-lg text-pine lg:hidden">{sub}</p>}<div className="rounded-[24px] bg-white p-5 sm:p-8">{children}</div></div>
    </div></div>
  );
}
