'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { CircleHelp, CirclePlus, House, MapPin, Menu, UserRound, X } from 'lucide-react';
import type { Destination } from '@simrayu/mock-data';
import { ConceptBar } from '@simrayu/storefront/concept-bar';
import { Photo } from './bits';
import { ButtonLink, Logo, cx } from './kit';
import { policies } from '@/lib/content';
import { useStore } from '@/lib/store';

export function Currency({ className }: { className?: string }) {
  const { currency, setCurrency } = useStore();
  return <div role="group" aria-label="Currency" className={cx('flex rounded-full bg-mint p-1', className)}>{(['NPR', 'USD'] as const).map((c) => <button key={c} type="button" aria-pressed={currency === c} onClick={() => setCurrency(c)} className={cx('min-h-9 rounded-full px-3 text-sm font-semibold', currency === c ? 'bg-pine text-white' : 'text-pine hover:bg-white')}>{c}</button>)}</div>;
}
/** A white pill that floats over the page. Phones also get a tab bar at the bottom. */
export function Header() {
  const path = usePathname(), { signedIn, ready } = useStore(), menu = useRef<HTMLDialogElement>(null), out = ready && !signedIn;
  const links = [['/', 'Home'], ['/destinations', 'Destinations'], ['/devices', 'Phone check'], ['/help', 'Help'], signedIn ? ['/account', 'My eSIMs'] : ['/track', 'Find my order']];
  const tabs = [['/', 'Home', House], ['/destinations', 'Plans', MapPin], ['/account?add', 'Add data', CirclePlus], ['/help', 'Help', CircleHelp], ['/account', 'Account', UserRound]] as const;
  const on = (h: string) => (h === '/' ? path === '/' : path.startsWith(h)), close = () => menu.current?.close();
  return (
    <>
      <ConceptBar concept="H" />
      <header className="sticky top-3 z-40 mx-auto mt-3 flex h-17 w-[calc(100%-24px)] max-w-[1240px] items-center gap-2 rounded-full bg-white pr-2.5 pl-5 shadow-[0_6px_24px_rgb(0_53_34/0.13)] sm:gap-3">
        <Link href="/" aria-label="SIMrayu home" className="mr-auto shrink-0"><Logo width={132} /></Link>
        <nav aria-label="Main" className="mr-auto hidden gap-1 xl:flex">{links.map(([h, l]) => <Link key={h} href={h} aria-current={on(h) ? 'page' : undefined} className={cx('inline-flex min-h-11 items-center rounded-full px-4 font-semibold text-pine', on(h) ? 'bg-mint' : 'hover:bg-mist')}>{l}</Link>)}</nav>
        <Currency className="max-xl:hidden" />
        {out && <><Link href="/sign-in" className="inline-flex min-h-11 items-center px-2 font-semibold whitespace-nowrap text-forest hover:underline">Sign in</Link><ButtonLink href="/sign-in?new=1" className="whitespace-nowrap max-sm:hidden">Sign up</ButtonLink></>}
        <button type="button" aria-haspopup="dialog" onClick={() => menu.current?.showModal()} className="grid size-12 place-items-center rounded-full bg-mint text-pine hover:bg-lime xl:hidden"><span className="sr-only">Menu</span><Menu aria-hidden /></button>
      </header>
      <dialog ref={menu} aria-label="Menu" onClick={(e) => { if (e.target === e.currentTarget) close(); }} className="m-0 ml-auto h-dvh max-h-none w-[min(24rem,100vw)] max-w-none bg-white text-pine backdrop:bg-pine/60">
        <div className="flex min-h-full flex-col p-5"><div className="flex items-center justify-between"><Currency /><button type="button" aria-label="Close menu" onClick={close} className="-mr-2 grid size-11 place-items-center"><X /></button></div>
          <nav aria-label="Menu" className="mt-6 grid">{links.map(([h, l]) => <Link key={h} href={h} onClick={close} aria-current={on(h) ? 'page' : undefined} className="rounded-full px-4 py-3.5 font-display text-2xl font-semibold hover:bg-mist aria-[current]:bg-mint">{l}</Link>)}</nav>
          {out && <div className="mt-8 grid gap-2"><ButtonLink href="/sign-in?new=1" onClick={close}>Sign up</ButtonLink><ButtonLink href="/sign-in" variant="secondary" onClick={close}>Sign in</ButtonLink></div>}</div>
      </dialog>
      <nav aria-label="Shortcuts" className="fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-[24px] bg-white p-1.5 shadow-[0_6px_26px_rgb(0_53_34/0.25)] md:hidden">{tabs.map(([h, l, I]) => { const here = h !== '/account?add' && on(h), to = h === '/account?add' ? (signedIn ? '/account' : '/track') : h; return <Link key={l} href={to} aria-current={here ? 'page' : undefined} className={cx('flex min-h-13 flex-1 flex-col items-center justify-center gap-0.5 rounded-[18px] text-xs font-semibold text-pine', here && 'bg-mint')}><I size={21} aria-hidden />{l}</Link>; })}</nav>
    </>
  );
}
export function Footer() {
  const { signedIn } = useStore();
  const groups: [string, [string, string][]][] = [['Travel', [['/destinations', 'Destinations'], ['/compare', 'All sizes'], ['/devices', 'Phone check'], ['/blog', 'Travel notes']]], ['Help', [['/help/install', 'Installation guide'], ['/track', 'Find my order'], ['/contact', 'Contact us'], [signedIn ? '/account' : '/sign-in', signedIn ? 'My eSIMs' : 'Sign in']]], ['SIMrayu', [['/about', 'About'], ['/about#photos', 'Photo credits']]], ['Policies', Object.entries(policies).map(([k, p]) => [`/policies/${k}`, p.title])]];
  return (
    <footer className="on-dark deep text-white"><div className="mx-auto max-w-[1240px] px-5 pt-14 pb-32 sm:px-8 md:pb-12">
      <div className="grid gap-10 lg:grid-cols-[1.1fr_3fr]"><div><Logo reverse width={170} /><p className="mt-4 max-w-60 text-mint">Travel eSIMs from Nepal, for wherever you land.</p></div><div className="grid grid-cols-2 gap-8 sm:grid-cols-4">{groups.map(([t, l]) => <div key={t}><h2 className="text-lg">{t}</h2><ul className="mt-2 text-[15px] text-mint">{l.map(([h, x]) => <li key={h}><Link href={h} className="inline-flex min-h-9 items-center hover:underline">{x}</Link></li>)}</ul></div>)}</div></div>
      <p className="mt-10 border-t border-white/20 pt-5 text-sm text-mint">© 2026 SIMrayu. Company registration details and social links will appear here before launch.</p>
    </div></footer>
  );
}
export const wrap = 'mx-auto max-w-[1240px] px-4 sm:px-6 min-[1300px]:px-0';
/** The deep green panel at the top of a page, with the place's photo fading in from the right. */
export const Banner = ({ title, sub, d, back, children }: { title: React.ReactNode; sub?: React.ReactNode; d?: Destination; back?: [string, string]; children?: React.ReactNode }) => (
  <div className="on-dark deep relative isolate rounded-[28px] text-white sm:rounded-[36px]">{d && <Photo d={d} large eager className="absolute inset-y-0 right-0 -z-10 h-full w-[62%] rounded-r-[inherit] mask-l-from-10% mask-l-to-95% max-sm:opacity-60" />}
    <div className="p-6 sm:p-10 lg:px-14 lg:py-12">{back && <Link href={back[0]} className="mb-3 inline-flex min-h-9 items-center font-semibold text-mint underline underline-offset-4 hover:no-underline">{back[1]}</Link>}<h1 className="max-w-3xl text-4xl leading-[1.02] sm:text-6xl">{title}</h1>{sub && <p className="mt-3 max-w-xl text-lg text-white">{sub}</p>}{children}</div></div>
);
export const Page = ({ children, narrow, className }: { children: React.ReactNode; narrow?: boolean; className?: string }) => <div className={cx('mx-auto min-h-[60svh] px-4 pt-10 pb-20 sm:px-6 sm:pt-16', narrow ? 'max-w-[840px]' : 'max-w-[1160px]', className)}>{children}</div>;
export const Title = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => <div className="mb-8 max-w-2xl"><h1 className="text-4xl leading-[1.02] sm:text-6xl">{children}</h1>{sub && <p className="mt-3 text-lg text-muted">{sub}</p>}</div>;
