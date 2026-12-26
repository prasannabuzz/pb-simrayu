'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { X } from 'lucide-react';
import { ConceptBar } from '@simrayu/storefront/concept-bar';
import { Button, ButtonLink, Logo, cx } from './kit';
import { policies } from '@/lib/content';
import { useStore } from '@/lib/store';

export function Currency({ className }: { className?: string }) {
  const { currency, setCurrency } = useStore();
  return <div role="group" aria-label="Currency" className={cx('flex rounded-[12px] bg-mint p-1', className)}>{(['NPR', 'USD'] as const).map((c) => <button key={c} type="button" aria-pressed={currency === c} onClick={() => setCurrency(c)} className={cx('min-h-9 rounded-[9px] px-3 text-sm font-semibold', currency === c ? 'bg-pine text-white' : 'text-pine hover:bg-white')}>{c}</button>)}</div>;
}
export function Header() {
  const path = usePathname();
  const { signedIn, ready } = useStore();
  const menu = useRef<HTMLDialogElement>(null);
  const out = ready && !signedIn;
  const links = [['/', 'Plan a trip'], ['/destinations', 'Places'], ['/devices', 'Phone check'], ['/help', 'Help'], signedIn ? ['/account', 'My eSIMs'] : ['/track', 'Find my order']];
  const on = (h: string) => (h === '/' ? path === '/' : path.startsWith(h));
  const close = () => menu.current?.close();
  return (
    <>
      <ConceptBar concept="C" />
      <header className="sticky top-0 z-40 flex h-18 items-center gap-2 border-b-2 border-pine bg-white px-4 sm:gap-4 sm:px-6">
        <Link href="/" aria-label="SIMrayu home" className="mr-auto shrink-0 lg:mr-4"><Logo width={132} /></Link>
        <nav aria-label="Main" className="mr-auto hidden gap-6 lg:flex">{links.map(([h, l]) => <Link key={h} href={h} aria-current={on(h) ? 'page' : undefined} className={cx('inline-flex min-h-11 items-center border-y-[3px] border-t-transparent font-semibold', on(h) ? 'border-b-lime text-pine' : 'border-b-transparent text-forest hover:text-pine')}>{l}</Link>)}</nav>
        <Currency className="max-lg:hidden" />
        {out && <><Link href="/sign-in" className="inline-flex min-h-11 items-center px-2 font-semibold whitespace-nowrap text-forest hover:underline">Sign in</Link><ButtonLink href="/sign-in?new=1" size="sm" className="whitespace-nowrap max-sm:hidden">Sign up</ButtonLink></>}
        <Button variant="secondary" size="sm" className="lg:hidden" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>Menu</Button>
      </header>
      <dialog ref={menu} aria-label="Menu" onClick={(e) => { if (e.target === e.currentTarget) close(); }} className="m-0 ml-auto h-dvh max-h-none w-[min(22rem,100vw)] max-w-none bg-white text-pine backdrop:bg-pine/60">
        <div className="flex min-h-full flex-col p-5">
          <div className="flex items-center justify-between"><Currency /><button type="button" aria-label="Close menu" onClick={close} className="-mr-2 grid size-11 place-items-center"><X /></button></div>
          <nav aria-label="Menu" className="mt-6 grid">{links.map(([h, l]) => <Link key={h} href={h} onClick={close} aria-current={on(h) ? 'page' : undefined} className="border-b border-mint py-3.5 font-display text-2xl font-bold aria-[current]:text-emerald">{l}</Link>)}</nav>
          {out && <div className="mt-8 grid gap-2"><ButtonLink href="/sign-in?new=1" onClick={close}>Sign up</ButtonLink><ButtonLink href="/sign-in" variant="secondary" onClick={close}>Sign in</ButtonLink></div>}
        </div>
      </dialog>
    </>
  );
}
export function Footer() {
  const { signedIn } = useStore();
  const links = [['/destinations', 'Places'], ['/compare', 'All sizes'], ['/help/install', 'Install guide'], ['/devices', 'Phone check'], ['/track', 'Find my order'], [signedIn ? '/account' : '/sign-in', signedIn ? 'My eSIMs' : 'Sign in'], ['/contact', 'Contact us'], ['/about', 'About'], ['/blog', 'Travel notes']];
  const a = 'inline-flex min-h-9 items-center hover:underline';
  return (
    <footer className="on-dark relative z-30 bg-pine text-white">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 sm:px-8 lg:grid-cols-[1fr_2fr]">
        <div><Logo reverse width={170} /><p className="mt-4 max-w-60 text-mint">Travel eSIMs from Nepal, for wherever you land.</p></div>
        <div><ul className="grid grid-cols-2 gap-x-6 text-lg font-semibold sm:grid-cols-3">{links.map(([h, l]) => <li key={h}><Link href={h} className={a}>{l}</Link></li>)}</ul>
          <ul className="mt-7 flex flex-wrap gap-x-6 border-t border-white/20 pt-5 text-[15px] text-mint">{Object.entries(policies).map(([k, p]) => <li key={k}><Link href={`/policies/${k}`} className={a}>{p.title}</Link></li>)}</ul>
          <p className="mt-5 text-sm text-mint">© 2026 SIMrayu. Company registration details and social links will appear here before launch.</p></div>
      </div>
    </footer>
  );
}
/** Pages without a trip of their own: one white sheet on the same sea. */
export const Page = ({ children, narrow, className }: { children: React.ReactNode; narrow?: boolean; className?: string }) => <div className="sea sm:px-6 sm:py-12 min-h-[70svh]"><div className={cx('mx-auto bg-white px-4 py-9 border-pine sm:rounded-[20px] sm:border-2 sm:p-12', narrow ? 'max-w-3xl' : 'max-w-5xl', className)}>{children}</div></div>;
export const Title = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => <div className="mb-8 max-w-2xl"><h1 className="text-4xl leading-[1.08] sm:text-5xl">{children}</h1>{sub && <p className="mt-3 text-lg text-muted">{sub}</p>}</div>;
