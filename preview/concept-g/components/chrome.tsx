'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Menu, MessageCircleQuestion, X } from 'lucide-react';
import type { Destination } from '@simrayu/mock-data';
import { ConceptBar } from '@simrayu/storefront/concept-bar';
import { PlaceSearch } from './bits';
import { ButtonLink, Logo, Mark, cx } from './kit';
import { Shapes } from './scene';
import { policies } from '@/lib/content';
import { useStore } from '@/lib/store';

export function Currency({ className }: { className?: string }) {
  const { currency, setCurrency } = useStore();
  return <div role="group" aria-label="Currency" className={cx('flex rounded-full bg-mint p-1', className)}>{(['NPR', 'USD'] as const).map((c) => <button key={c} type="button" aria-pressed={currency === c} onClick={() => setCurrency(c)} className={cx('min-h-9 rounded-full px-3 text-sm font-semibold', currency === c ? 'bg-pine text-white' : 'text-pine hover:bg-white')}>{c}</button>)}</div>;
}
/** Tall at the top of the page: logo, links, then the search. One slim bar with the search once you scroll. */
export function Header() {
  const path = usePathname(), router = useRouter(), { signedIn, ready } = useStore();
  const menu = useRef<HTMLDialogElement>(null), [slim, setSlim] = useState(false);
  useEffect(() => { const f = () => setSlim(scrollY > 260); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  const links = [['/', 'Home'], ['/destinations', 'eSIM store'], ['/devices', 'Phone check'], ['/help', 'Help'], signedIn ? ['/account', 'My eSIMs'] : ['/track', 'Find my order']];
  const on = (h: string) => (h === '/' ? path === '/' : path.startsWith(h)), close = () => menu.current?.close();
  const go = (d: Destination) => router.push(`/destinations/${d.slug}`), out = ready && !signedIn;
  const account = (full?: boolean) => signedIn ? <ButtonLink href="/account" className={cx('whitespace-nowrap', !full && 'max-lg:hidden')} onClick={close}>My eSIMs</ButtonLink> : <><ButtonLink href="/sign-in" variant="secondary" className={cx('whitespace-nowrap', !full && 'max-lg:hidden')} onClick={close}>Sign in</ButtonLink><ButtonLink href="/sign-in?new=1" className={cx('whitespace-nowrap', !full && 'max-lg:hidden')} onClick={close}>Sign up</ButtonLink></>;
  const burger = (label: string, cls?: string) => <button type="button" aria-haspopup="dialog" aria-label={label} onClick={() => menu.current?.showModal()} className={cx('flex min-h-11 shrink-0 items-center gap-2 rounded-full px-2 font-semibold text-pine hover:bg-mint', cls)}><span className="max-sm:sr-only">Menu</span><Menu aria-hidden /></button>;
  return (
    <>
      <ConceptBar concept="G" />
      <header className="relative z-40 px-4 pt-4 sm:px-8 lg:px-12 lg:pt-7">
        <div className="flex items-center gap-3"><Link href="/" aria-label="SIMrayu home" className="mr-auto shrink-0"><Logo width={150} /></Link><Currency className="max-lg:hidden" />{ready && account()}{out && <Link href="/sign-in" className="inline-flex min-h-11 items-center px-2 font-semibold text-forest hover:underline lg:hidden">Sign in</Link>}{burger('Menu', 'lg:hidden')}</div>
        <nav aria-label="Main" className="mt-6 hidden justify-center gap-9 lg:flex">{links.map(([h, l]) => <Link key={h} href={h} aria-current={on(h) ? 'page' : undefined} className={cx('inline-flex min-h-10 items-center text-[17px] font-semibold text-pine underline-offset-6 hover:underline', on(h) && 'underline decoration-2')}>{l}</Link>)}</nav>
        <div className="mt-4 flex items-center gap-6 before:h-px before:flex-1 before:bg-pine/30 after:h-px after:flex-1 after:bg-pine/30 max-lg:before:hidden max-lg:after:hidden"><div className="w-full lg:w-[78%] lg:max-w-[1100px]"><PlaceSearch onPick={go} /></div></div>
        {slim && <div className="fixed inset-x-0 top-0 z-50 flex items-center gap-3 bg-white px-4 py-2.5 shadow-soft sm:gap-4 sm:px-8 lg:px-12"><Link href="/" aria-label="SIMrayu, back to the front page" className="shrink-0"><span className="max-sm:hidden"><Logo width={132} /></span><span className="sm:hidden"><Mark size={34} /></span></Link><PlaceSearch compact onPick={go} />{ready && account()}{burger('Open the menu')}</div>}
      </header>
      <dialog ref={menu} aria-label="Menu" onClick={(e) => { if (e.target === e.currentTarget) close(); }} className="m-0 ml-auto h-dvh max-h-none w-[min(24rem,100vw)] max-w-none bg-mist text-pine backdrop:bg-pine/60">
        <div className="flex min-h-full flex-col p-5">
          <div className="flex items-center justify-between"><Currency /><button type="button" aria-label="Close menu" onClick={close} className="-mr-2 grid size-11 place-items-center"><X /></button></div>
          <nav aria-label="Menu" className="mt-6 grid gap-2">{links.map(([h, l]) => <Link key={h} href={h} onClick={close} aria-current={on(h) ? 'page' : undefined} className="rounded-[14px] bg-white px-5 py-3.5 font-display text-xl font-bold shadow-soft aria-[current]:bg-mint">{l}</Link>)}</nav>
          {out && <div className="mt-8 grid grid-cols-2 gap-2">{account(true)}</div>}
        </div>
      </dialog>
      {!/^\/(destinations\/|plans|checkout|pay|contact)/.test(path) && <aside aria-label="Help"><Link href="/contact" aria-label="Get help" className="fixed right-4 bottom-4 z-30 grid size-14 place-items-center rounded-full bg-pine text-white shadow-[0_6px_18px_rgb(0_53_34/0.3)] hover:bg-forest sm:right-6 sm:bottom-6"><MessageCircleQuestion aria-hidden size={26} /></Link></aside>}
    </>
  );
}
export const Backdrop = ({ children }: { children: React.ReactNode }) => <div className="relative isolate"><Shapes />{children}</div>;
export function Footer() {
  const { signedIn } = useStore();
  const groups: [string, [string, string][]][] = [['Store', [['/destinations', 'All locations'], ['/compare', 'All sizes'], ['/devices', 'Phone check']]], ['Help', [['/help', 'Help centre'], ['/help/install', 'Install guide'], ['/track', 'Find my order'], ['/contact', 'Contact us']]], ['SIMrayu', [['/about', 'About'], ['/blog', 'Travel notes'], [signedIn ? '/account' : '/sign-in', signedIn ? 'My eSIMs' : 'Sign in']]], ['Policies', Object.entries(policies).map(([k, p]) => [`/policies/${k}`, p.title])]];
  return (
    <footer className="on-dark relative rounded-t-[36px] bg-pine text-white sm:rounded-t-[56px]"><div className="mx-auto max-w-[1240px] px-6 pt-14 pb-24 sm:px-10">
      <div className="grid gap-10 lg:grid-cols-[1.1fr_3fr]"><div><Logo reverse width={170} /><p className="mt-4 max-w-60 text-mint">Travel eSIMs from Nepal, for wherever you land.</p></div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">{groups.map(([t, l]) => <div key={t}><h2 className="text-lg">{t}</h2><ul className="mt-2 text-[15px] text-mint">{l.map(([h, x]) => <li key={h}><Link href={h} className="inline-flex min-h-9 items-center hover:underline">{x}</Link></li>)}</ul></div>)}</div></div>
      <p className="mt-10 border-t border-white/20 pt-5 text-sm text-mint">© 2026 SIMrayu. Company registration details and social links will appear here before launch.</p>
    </div></footer>
  );
}
export const Crumbs = ({ items }: { items: [string, string?][] }) => <nav aria-label="Breadcrumb"><ol className="flex flex-wrap items-center gap-x-2 text-[15px] text-pine">{items.map(([l, h], i) => <li key={l} className="flex min-h-9 items-center gap-2">{i > 0 && <span aria-hidden>›</span>}{h ? <Link href={h} className="hover:underline">{l}</Link> : <strong aria-current="page">{l}</strong>}</li>)}</ol></nav>;
export const Page = ({ children, narrow, className }: { children: React.ReactNode; narrow?: boolean; className?: string }) => <div className={cx('mx-auto min-h-[60svh] px-4 pt-10 pb-20 sm:px-8 sm:pt-14', narrow ? 'max-w-[840px]' : 'max-w-[1160px]', className)}>{children}</div>;
export const Title = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => <div className="mb-8 max-w-2xl"><h1 className="text-4xl leading-tight sm:text-5xl">{children}</h1>{sub && <p className="mt-2 text-lg text-muted">{sub}</p>}</div>;
