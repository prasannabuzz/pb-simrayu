'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CircleHelp, MapPin, Menu, Smartphone, Sparkles, X } from 'lucide-react';
import type { Destination } from '@simrayu/mock-data';
import { ConceptBar } from '@simrayu/storefront/concept-bar';
import { PlaceSearch } from './bits';
import { Button, ButtonLink, Logo, Mark, cx } from './kit';
import { Shapes } from './scene';
import { Signpost } from './signpost';
import { policies } from '@/lib/content';
import { useStore } from '@/lib/store';

export const wrap = 'mx-auto max-w-[1200px] px-4 sm:px-8';
export function Currency({ className }: { className?: string }) {
  const { currency, setCurrency } = useStore();
  return <div role="group" aria-label="Currency" className={cx('flex rounded-full bg-mint p-1', className)}>{(['NPR', 'USD'] as const).map((c) => <button key={c} type="button" aria-pressed={currency === c} onClick={() => setCurrency(c)} className={cx('min-h-9 rounded-full px-3 text-sm font-semibold', currency === c ? 'bg-pine text-white' : 'text-pine hover:bg-white')}>{c}</button>)}</div>;
}
function useNav() {
  const path = usePathname(), { signedIn } = useStore();
  return { signedIn, at: (...starts: string[]) => starts.some((s) => path === s || (s !== '/' && path.startsWith(s + '/'))) };
}
/** Logo, search and account stay in view. Once the menu links scroll away, a Menu button joins them and opens the same links in a side panel.
 *  On a phone the search row stays, with the leaf and the Menu button beside it. Tablets have no link row, so they always show the button. So do phones under 360 px, where "Sign in" or "Sign out" only fits inside the panel. */
export function Header() {
  const router = useRouter(), { signedIn, at } = useNav(), { ready, setSignedIn } = useStore();
  const menu = useRef<HTMLDialogElement>(null), [away, setAway] = useState(false), close = () => menu.current?.close();
  useEffect(() => { const f = () => setAway(scrollY > 84); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  const signOut = () => { close(); setSignedIn(false); router.push('/'); };
  const links = [['/', 'Find a plan'], ['/destinations', 'Destinations'], ['/devices', 'Phone check'], ['/help', 'Help'], signedIn ? ['/account', 'My eSIMs'] : ['/track', 'Find my order']];
  const isOn = (h: string) => (h === '/destinations' ? at('/destinations', '/plans', '/compare') : at(h));
  const menuButton = (cls?: string) => <button type="button" aria-haspopup="dialog" aria-label="Open the menu" onClick={() => menu.current?.showModal()} className={cx('flex min-h-11 shrink-0 items-center gap-2 rounded-full px-2.5 font-semibold text-pine hover:bg-mint', cls)}><span className="max-sm:sr-only">Menu</span><Menu aria-hidden /></button>;
  return (
    <>
      <ConceptBar concept="S" />
      <header className="sticky -top-14 z-40 bg-mist max-lg:shadow-soft lg:top-0 lg:border-b lg:border-pine/15">
        <div className={cx(wrap, 'flex flex-wrap items-center gap-x-3 pb-2.5 lg:h-19 lg:flex-nowrap lg:gap-x-4 lg:pb-0', signedIn && 'max-sm:gap-x-2')}>
          <div className="mr-auto flex h-16 shrink-0 items-center"><Link href="/" aria-label="SIMrayu home"><Logo width={140} /></Link></div>
          <div className="flex w-full items-center gap-2 max-lg:order-last lg:mx-4 lg:max-w-[480px]">{away && <Link href="/" aria-label="SIMrayu, back to the front page" className="grid size-11 shrink-0 place-items-center lg:hidden"><Mark size={34} /></Link>}<div className="min-w-0 flex-1"><PlaceSearch compact onPick={(d: Destination) => router.push(`/destinations/${d.slug}`)} /></div>{menuButton(cx('-mr-1.5 lg:hidden', !away && 'min-[360px]:max-md:hidden'))}</div>
          <Currency className={cx('max-[374px]:[&>button]:px-2.5 lg:ml-auto', away && 'lg:max-xl:hidden')} />
          {ready && (signedIn ? <><button type="button" onClick={signOut} className="inline-flex min-h-11 items-center font-semibold whitespace-nowrap text-forest underline-offset-4 hover:underline max-[359px]:hidden sm:px-1">Sign out</button><ButtonLink href="/account" className="whitespace-nowrap max-lg:hidden">My eSIMs</ButtonLink></> : <><Link href="/sign-in" className="inline-flex min-h-11 items-center px-1 max-[359px]:hidden font-semibold whitespace-nowrap text-forest underline-offset-4 hover:underline">Sign in</Link><ButtonLink href="/sign-in?new=1" className="whitespace-nowrap max-lg:hidden">Sign up</ButtonLink></>)}
          {away && menuButton('-mr-2.5 max-lg:hidden')}
        </div>
      </header>
      <nav aria-label="Main" className="hidden lg:block"><div className={cx(wrap, 'flex gap-1 pt-3')}>{links.map(([h, l], i) => { const on = isOn(h!); return <Link key={h} href={h!} aria-current={on ? 'page' : undefined} className={cx('inline-flex min-h-10 items-center rounded-full px-4 text-[15px] font-semibold', i === 0 && '-ml-4', on ? 'bg-mint text-pine' : 'text-pine underline-offset-6 hover:underline')}>{l}</Link>; })}</div></nav>
      <dialog ref={menu} aria-label="Menu" onClick={(e) => { if (e.target === e.currentTarget) close(); }} className="m-0 ml-auto h-dvh max-h-none w-[min(24rem,100vw)] max-w-none bg-mist text-pine backdrop:bg-pine/60">
        <div className="flex min-h-full flex-col p-5">
          <div className="flex items-center justify-between"><Currency /><button type="button" aria-label="Close menu" onClick={close} className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-mint"><X aria-hidden /></button></div>
          <nav aria-label="Menu" className="mt-6 grid gap-2">{links.map(([h, l]) => <Link key={h} href={h!} onClick={close} aria-current={isOn(h!) ? 'page' : undefined} className="rounded-[14px] bg-white px-5 py-3.5 font-display text-xl font-bold shadow-soft hover:bg-mint aria-[current]:bg-mint">{l}</Link>)}</nav>
          {ready && !signedIn && <div className="mt-8 grid grid-cols-2 gap-2"><ButtonLink href="/sign-in" variant="secondary" onClick={close}>Sign in</ButtonLink><ButtonLink href="/sign-in?new=1" onClick={close}>Sign up</ButtonLink></div>}
          {ready && signedIn && <Button variant="secondary" onClick={signOut} className="mt-8 w-full">Sign out</Button>}
        </div>
      </dialog>
    </>
  );
}
/** On phones the main menu sits at the thumb, always visible. */
export function TabBar() {
  const { signedIn, at } = useNav();
  const tabs = [
    { href: '/', label: 'Find a plan', icon: Sparkles, on: at('/') },
    { href: '/destinations', label: 'Destinations', icon: MapPin, on: at('/destinations', '/plans', '/compare') },
    { href: signedIn ? '/account' : '/track', label: 'My eSIM', icon: Smartphone, on: at('/account', '/track', '/orders', '/sign-in', '/reset-password') },
    { href: '/help', label: 'Help', icon: CircleHelp, on: at('/help', '/devices', '/contact') },
  ];
  return <nav aria-label="Main, phone" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-mint bg-white pb-[env(safe-area-inset-bottom)] md:hidden">{tabs.map((n) => <Link key={n.href} href={n.href} aria-current={n.on ? 'page' : undefined} className={cx('flex h-[59px] flex-col items-center justify-center gap-1 text-xs font-semibold', n.on ? 'text-pine' : 'text-muted')}><span className={cx('grid h-7 w-14 place-items-center rounded-full', n.on && 'bg-mint')}><n.icon size={21} aria-hidden /></span>{n.label}</Link>)}</nav>;
}
export const Backdrop = ({ children }: { children: React.ReactNode }) => <div className="relative isolate"><Shapes />{children}</div>;
/** Loose shapes on the footer, as on the page behind it. Wide screens only: on narrower ones they would sit under the links. */
const loose = ['-top-10 left-[44%] size-24 rounded-full bg-peach', 'top-28 -left-10 size-20 rotate-45 bg-white/60', 'top-44 -right-8 size-20 rotate-45 bg-white/60', 'bottom-20 left-[4%] h-28 w-14 rotate-60 rounded-t-full bg-peach', 'bottom-24 right-[4%] h-28 w-14 rotate-60 rounded-b-full bg-peach'];
export function Footer() {
  const { signedIn } = useStore();
  const groups: [string, [string, string][]][] = [['Shop', [['/destinations', 'All destinations'], ['/compare', 'All sizes'], ['/devices', 'Phone check']]], ['Help', [['/help', 'Help centre'], ['/help/install', 'Install guide'], ['/contact', 'Contact us']]], ['Your eSIM', [['/track', 'Find my order'], [signedIn ? '/account' : '/sign-in', signedIn ? 'My eSIMs' : 'Sign in']]], ['SIMrayu', [['/about', 'About'], ['/blog', 'Travel notes']]]];
  return (
    <footer className="relative isolate mt-20 overflow-hidden rounded-t-[36px] bg-sky text-pine sm:mt-24 sm:rounded-t-[56px]">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 max-xl:hidden">{loose.map((c) => <span key={c} className={`absolute ${c}`} />)}</div>
      <div className={cx(wrap, 'pt-14 pb-24 sm:pt-18 md:pb-12')}>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">{groups.map(([t, l]) => <div key={t}><h2 className="text-lg">{t}</h2><ul className="mt-2 text-[15px]">{l.map(([h, x]) => <li key={h}><Link href={h} className="inline-flex min-h-9 items-center hover:underline">{x}</Link></li>)}</ul></div>)}</div>
        <Signpost className="mt-10 block h-auto w-full max-sm:-mx-3 max-sm:w-[calc(100%+1.5rem)] sm:mt-12" />
        <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 text-[15px]"><li className="max-sm:w-full max-sm:text-center">© 2026 SIMrayu</li>{Object.entries(policies).map(([k, p]) => <li key={k}><Link href={`/policies/${k}`} className="inline-flex min-h-9 items-center hover:underline">{p.title}</Link></li>)}</ul>
        <p className="mt-2 text-center text-sm">Company registration details and social links will appear here before launch.</p>
      </div></footer>
  );
}
export const Crumbs = ({ items }: { items: [string, string?][] }) => <nav aria-label="Breadcrumb"><ol className="flex flex-wrap items-center gap-x-2 text-[15px] text-pine">{items.map(([l, h], i) => <li key={l} className="flex min-h-9 items-center gap-2">{i > 0 && <span aria-hidden>›</span>}{h ? <Link href={h} className="hover:underline">{l}</Link> : <strong aria-current="page">{l}</strong>}</li>)}</ol></nav>;
export const Page = ({ children, narrow, className }: { children: React.ReactNode; narrow?: boolean; className?: string }) => <div className={cx('mx-auto min-h-[50svh] px-4 pt-8 sm:px-8 sm:pt-12', narrow ? 'max-w-[840px]' : 'max-w-[1200px]', className)}>{children}</div>;
export const Title = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => <div className="mb-8 max-w-2xl"><h1 className="text-4xl leading-[1.08] sm:text-5xl">{children}</h1>{sub && <p className="mt-3 text-lg text-muted">{sub}</p>}</div>;
