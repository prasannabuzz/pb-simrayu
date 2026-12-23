'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Menu, User, X } from 'lucide-react';
import { Logo, cx } from '@simrayu/ui';
import { ConceptBar } from '@simrayu/storefront/concept-bar';
import { policies } from '@/lib/content';
import { useStore } from '@/lib/store';

const links = [['/destinations', 'Destinations'], ['/devices', 'Phone check'], ['/help', 'Help'], ['/track', 'Find my order']];

function CurrencySwitch() {
  const { currency, setCurrency } = useStore();
  return <div role="group" aria-label="Currency" className="flex rounded-full border border-forest/30 p-0.5">{(['NPR', 'USD'] as const).map((c) => <button key={c} type="button" aria-pressed={currency === c} onClick={() => setCurrency(c)} className={cx('min-h-9 rounded-full px-3 text-sm font-semibold', currency === c ? 'bg-pine text-white' : 'text-forest')}>{c}</button>)}</div>;
}
export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const { signedIn } = useStore();
  useEffect(() => setOpen(false), [path]);
  const on = (h: string) => path === h || path.startsWith(h + '/');
  return (
    <>
      <ConceptBar concept="A" />
      <header className="sticky top-0 z-40 border-b border-mint bg-white" onKeyDown={(e) => { if (e.key === 'Escape' && open) { setOpen(false); btn.current?.focus(); } }}>
        <div className="mx-auto flex h-18 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" aria-label="SIMrayu home" className="mr-auto shrink-0 lg:mr-6"><Logo width={136} /></Link>
          <nav aria-label="Main" className="mr-auto hidden gap-1 lg:flex">{links.map(([h, l]) => <Link key={h} href={h} aria-current={on(h) ? 'page' : undefined} className={cx('rounded-full px-4 py-2.5 text-[15px] font-medium', on(h) ? 'bg-mint text-pine' : 'text-ink hover:bg-mist')}>{l}</Link>)}</nav>
          <CurrencySwitch />
          <Link href={signedIn ? '/account' : '/sign-in'} className="hidden min-h-11 items-center gap-2 rounded-full px-3 text-[15px] font-semibold text-forest hover:bg-mist lg:flex"><User size={18} aria-hidden />{signedIn ? 'My eSIMs' : 'Sign in'}</Link>
          <button ref={btn} type="button" aria-expanded={open} aria-controls="menu" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)} className="-mr-2 grid size-11 place-items-center text-pine lg:hidden">{open ? <X /> : <Menu />}</button>
        </div>
        {open && <nav id="menu" aria-label="Main" className="border-t border-mint px-4 py-3 lg:hidden">{[...links, [signedIn ? '/account' : '/sign-in', signedIn ? 'My eSIMs' : 'Sign in']].map(([h, l]) => <Link key={h} href={h} className="block rounded-[10px] px-3 py-3 text-lg font-medium text-pine hover:bg-mist">{l}</Link>)}</nav>}
      </header>
    </>
  );
}
export function Footer() {
  const cols: [string, string[][]][] = [
    ['Shop', [['/destinations', 'Countries'], ['/destinations?type=region', 'Regions'], ['/destinations?type=global', 'Global'], ['/compare', 'Compare plans']]],
    ['Help', [['/help', 'Help centre'], ['/help/install', 'Install guide'], ['/devices', 'Phone check'], ['/track', 'Find my order'], ['/contact', 'Contact us']]],
    ['SIMrayu', [['/about', 'About'], ['/blog', 'Travel notes']]],
    ['Policies', Object.entries(policies).map(([k, p]) => [`/policies/${k}`, p.title])],
  ];
  return (
    <footer className="on-dark mt-20 bg-pine text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1.2fr]">
        <div><Logo reverse width={160} /><p className="mt-4 max-w-60 text-mint">Travel eSIMs from Nepal, for wherever you land.</p></div>
        {cols.map(([t, ls]) => <div key={t}><h2 className="text-lg">{t}</h2><ul className="mt-2">{ls.map(([h, l]) => <li key={h}><Link href={h} className="inline-block py-1.5 text-[15px] text-mint hover:text-white hover:underline">{l}</Link></li>)}</ul></div>)}
      </div>
      <p className="border-t border-white/15 px-4 py-5 text-center text-sm text-mint">© 2026 SIMrayu. Company registration details and social links will appear here before launch.</p>
    </footer>
  );
}
export const Page = ({ children, narrow, className }: { children: React.ReactNode; narrow?: boolean; className?: string }) => <div className={cx('mx-auto px-4 pt-10 sm:px-6', narrow ? 'max-w-3xl' : 'max-w-6xl', className)}>{children}</div>;
export const Title = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => <div className="mb-8 max-w-2xl"><h1 className="text-4xl leading-[1.1] font-extrabold sm:text-5xl">{children}</h1>{sub && <p className="mt-3 text-lg text-muted">{sub}</p>}</div>;
