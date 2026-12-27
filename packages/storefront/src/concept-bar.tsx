'use client';
import { usePathname } from 'next/navigation';

const all = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S'] as const;
type Concept = (typeof all)[number];

/** Prototype notice plus the switch between design concepts. Only the designs in the preview folder use it.
 *  Plain links, because each concept is a separate app under its own path. */
export function ConceptBar({ concept }: { concept: Concept }) {
  const here = usePathname(), path = here === '/reset-password' ? '/sign-in' : here; // only Concepts J to S have a page for a new password
  const to = (c: string) => `/concept-${c.toLowerCase()}${path === '/' ? '' : path}`;
  const link = 'inline-flex min-h-8 items-center underline underline-offset-4 hover:no-underline';
  return (
    <aside aria-label="Prototype notice" className="flex flex-wrap items-center justify-center gap-x-5 bg-lime px-4 max-sm:gap-x-3 py-1 text-center text-[13px] font-semibold text-pine">
      <span>Concept {concept}. Sample data, nothing is sold.</span>
      <span className="inline-flex flex-wrap items-center justify-center max-sm:order-last max-sm:max-w-56 sm:gap-x-1"><span className="whitespace-nowrap max-sm:sr-only">See it in</span> {all.filter((c) => c !== concept).map((c) => <a key={c} href={to(c)} aria-label={`See this page in Concept ${c}`} className={`${link} min-w-6 justify-center sm:min-w-7`} onClick={(e) => { e.currentTarget.href = to(c) + window.location.search; }}>{c}</a>)}</span>
      <a href="/" className={link}>All designs</a>
    </aside>
  );
}
