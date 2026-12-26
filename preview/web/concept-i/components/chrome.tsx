'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { CircleHelp, MapPin, Smartphone, Sparkles } from 'lucide-react';
import type { Destination } from '@simrayu/mock-data';
import { Waves } from '@simrayu/ui';
import { ConceptBar } from '@simrayu/storefront/concept-bar';
import { PlaceSearch } from './bits';
import { ButtonLink, Logo, cx } from './kit';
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
/** Logo, search and account stay in view. On a phone only the search does, because the menu is at the bottom. */
export function Header() {
  const router = useRouter(), { signedIn, at } = useNav(), { ready } = useStore();
  const links = [['/', 'Find a plan'], ['/destinations', 'Destinations'], ['/devices', 'Phone check'], ['/help', 'Help'], signedIn ? ['/account', 'My eSIMs'] : ['/track', 'Find my order']];
  return (
    <>
      <ConceptBar concept="I" />
      <header className="sticky -top-16 z-40 bg-white max-lg:shadow-soft lg:top-0">
        <div className={cx(wrap, 'flex flex-wrap items-center gap-x-3 pb-2.5 lg:h-19 lg:flex-nowrap lg:gap-x-4 lg:pb-0')}>
          <div className="mr-auto flex h-16 shrink-0 items-center"><Link href="/" aria-label="SIMrayu home"><Logo width={140} /></Link></div>
          <div className="w-full max-lg:order-last lg:mx-4 lg:max-w-[480px]"><PlaceSearch compact onPick={(d: Destination) => router.push(`/destinations/${d.slug}`)} /></div>
          <Currency className="lg:ml-auto" />
          {ready && (signedIn ? <ButtonLink href="/account" className="whitespace-nowrap max-lg:hidden">My eSIMs</ButtonLink> : <><Link href="/sign-in" className="inline-flex min-h-11 items-center px-1 font-semibold whitespace-nowrap text-forest underline-offset-4 hover:underline">Sign in</Link><ButtonLink href="/sign-in?new=1" className="whitespace-nowrap max-lg:hidden">Sign up</ButtonLink></>)}
        </div>
      </header>
      <nav aria-label="Main" className="on-dark hidden bg-pine lg:block"><div className={cx(wrap, 'flex gap-1 py-1.5')}>{links.map(([h, l], i) => { const on = h === '/destinations' ? at('/destinations', '/plans', '/compare') : at(h!); return <Link key={h} href={h!} aria-current={on ? 'page' : undefined} className={cx('inline-flex min-h-10 items-center rounded-full px-4 text-[15px] font-semibold', i === 0 && '-ml-4', on ? 'bg-forest text-white' : 'text-mint hover:text-white')}>{l}</Link>; })}</div></nav>
    </>
  );
}
/** On phones the main menu sits at the thumb, always visible. */
export function TabBar() {
  const { signedIn, at } = useNav();
  const tabs = [
    { href: '/', label: 'Find a plan', icon: Sparkles, on: at('/') },
    { href: '/destinations', label: 'Destinations', icon: MapPin, on: at('/destinations', '/plans', '/compare') },
    { href: signedIn ? '/account' : '/track', label: 'My eSIM', icon: Smartphone, on: at('/account', '/track', '/orders', '/sign-in') },
    { href: '/help', label: 'Help', icon: CircleHelp, on: at('/help', '/devices', '/contact') },
  ];
  return <nav aria-label="Main, phone" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-mint bg-white pb-[env(safe-area-inset-bottom)] md:hidden">{tabs.map((n) => <Link key={n.href} href={n.href} aria-current={n.on ? 'page' : undefined} className={cx('flex h-[59px] flex-col items-center justify-center gap-1 text-xs font-semibold', n.on ? 'text-pine' : 'text-muted')}><span className={cx('grid h-7 w-14 place-items-center rounded-full', n.on && 'bg-mint')}><n.icon size={21} aria-hidden /></span>{n.label}</Link>)}</nav>;
}
export function Footer() {
  const { signedIn } = useStore();
  const groups: [string, [string, string][]][] = [['Shop', [['/destinations', 'All destinations'], ['/compare', 'All sizes'], ['/devices', 'Phone check']]], ['Help', [['/help', 'Help centre'], ['/help/install', 'Install guide'], ['/track', 'Find my order'], ['/contact', 'Contact us']]], ['SIMrayu', [['/about', 'About'], ['/blog', 'Travel notes'], [signedIn ? '/account' : '/sign-in', signedIn ? 'My eSIMs' : 'Sign in']]], ['Policies', Object.entries(policies).map(([k, p]) => [`/policies/${k}`, p.title])]];
  return (
    <footer className="mt-20"><Waves className="-mb-px h-16 sm:h-24" seed={3} />
      <div className="on-dark bg-pine text-white"><div className={cx(wrap, 'pt-12 pb-24 md:pb-10')}>
        <div className="grid gap-10 lg:grid-cols-[1.1fr_3fr]"><div><Logo reverse width={170} /><p className="mt-4 max-w-60 text-mint">Travel eSIMs from Nepal, for wherever you land.</p></div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">{groups.map(([t, l]) => <div key={t}><h2 className="text-lg">{t}</h2><ul className="mt-2 text-[15px] text-mint">{l.map(([h, x]) => <li key={h}><Link href={h} className="inline-flex min-h-9 items-center hover:underline">{x}</Link></li>)}</ul></div>)}</div></div>
        <p className="mt-10 border-t border-white/20 pt-5 text-sm text-mint">© 2026 SIMrayu. Company registration details and social links will appear here before launch.</p>
      </div></div></footer>
  );
}
export const Crumbs = ({ items }: { items: [string, string?][] }) => <nav aria-label="Breadcrumb"><ol className="flex flex-wrap items-center gap-x-2 text-[15px] text-pine">{items.map(([l, h], i) => <li key={l} className="flex min-h-9 items-center gap-2">{i > 0 && <span aria-hidden>›</span>}{h ? <Link href={h} className="hover:underline">{l}</Link> : <strong aria-current="page">{l}</strong>}</li>)}</ol></nav>;
export const Page = ({ children, narrow, className }: { children: React.ReactNode; narrow?: boolean; className?: string }) => <div className={cx('mx-auto min-h-[50svh] px-4 pt-8 sm:px-8 sm:pt-12', narrow ? 'max-w-[840px]' : 'max-w-[1200px]', className)}>{children}</div>;
export const Title = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => <div className="mb-8 max-w-2xl"><h1 className="text-4xl leading-[1.08] sm:text-5xl">{children}</h1>{sub && <p className="mt-3 text-lg text-muted">{sub}</p>}</div>;
