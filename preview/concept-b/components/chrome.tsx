'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CircleHelp, MapPin, Smartphone, Sparkles } from 'lucide-react';
import { ConceptBar } from '@simrayu/storefront/concept-bar';
import { ButtonLink, Logo, cx } from './kit';
import { policies } from '@/lib/content';
import { useStore } from '@/lib/store';

function useNav() {
  const path = usePathname();
  const { signedIn } = useStore();
  const at = (...starts: string[]) => starts.some((s) => path === s || path.startsWith(s + '/'));
  return [
    { href: '/', label: 'Find a plan', icon: Sparkles, on: path === '/' },
    { href: '/destinations', label: 'Places', icon: MapPin, on: at('/destinations', '/plans', '/compare') },
    { href: signedIn ? '/account' : '/track', label: 'My eSIM', icon: Smartphone, on: at('/account', '/track', '/orders', '/sign-in') },
    { href: '/help', label: 'Help', icon: CircleHelp, on: at('/help', '/devices', '/contact') },
  ];
}
function Currency() {
  const { currency, setCurrency } = useStore();
  return <div role="group" aria-label="Currency" className="flex">{(['NPR', 'USD'] as const).map((c) => <button key={c} type="button" aria-pressed={currency === c} onClick={() => setCurrency(c)} className={cx('min-h-11 px-2 text-[15px] font-semibold', currency === c ? 'text-pine underline decoration-emerald decoration-4 underline-offset-8' : 'text-muted hover:text-pine')}>{c}</button>)}</div>;
}
export function Header() {
  const nav = useNav();
  const { signedIn, ready } = useStore();
  return (
    <>
      <ConceptBar concept="B" />
      <header className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-4 lg:gap-6 sm:px-8">
        <Link href="/" aria-label="SIMrayu home"><Logo width={132} /></Link>
        <nav aria-label="Main" className="ml-auto hidden gap-5 md:flex lg:gap-7">{nav.map((n) => <Link key={n.href} href={n.href} aria-current={n.on ? 'page' : undefined} className={cx('inline-flex min-h-11 items-center font-semibold', n.on ? 'text-pine underline decoration-emerald decoration-4 underline-offset-8' : 'text-forest hover:text-pine')}>{n.label}</Link>)}</nav>
        <div className="flex items-center gap-1 sm:gap-3"><Currency />
          {ready && !signedIn && <><Link href="/sign-in" className="inline-flex min-h-11 items-center px-1 font-semibold whitespace-nowrap text-forest underline-offset-4 hover:underline">Sign in</Link><ButtonLink href="/sign-in?new=1" size="sm" className="max-lg:hidden">Sign up</ButtonLink></>}
        </div>
      </header>
    </>
  );
}
/** On phones the main menu sits at the thumb, always visible. */
export function TabBar() {
  const nav = useNav();
  return <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-mint bg-white pb-[env(safe-area-inset-bottom)] md:hidden">{nav.map((n) => <Link key={n.href} href={n.href} aria-current={n.on ? 'page' : undefined} className={cx('flex min-h-15 flex-col items-center justify-center gap-1 text-xs font-semibold', n.on ? 'bg-mint text-pine' : 'text-muted')}><n.icon size={22} aria-hidden />{n.label}</Link>)}</nav>;
}
export function Footer() {
  const links = [['/help/install', 'Install guide'], ['/devices', 'Phone check'], ['/compare', 'All sizes'], ['/contact', 'Contact us'], ['/about', 'About'], ['/blog', 'Travel notes']];
  const a = 'inline-flex min-h-9 items-center hover:underline';
  return (
    <footer className="mt-24 bg-mint pb-20 text-pine md:pb-0">
      <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-8">
        <ul className="flex flex-wrap gap-x-7 gap-y-1 text-lg font-semibold">{links.map(([h, l]) => <li key={h}><Link href={h} className={a}>{l}</Link></li>)}</ul>
        <ul className="mt-4 flex flex-wrap gap-x-6 text-[15px]">{Object.entries(policies).map(([k, p]) => <li key={k}><Link href={`/policies/${k}`} className={a}>{p.title}</Link></li>)}</ul>
        <p className="mt-6 text-sm">© 2026 SIMrayu. Company registration details and social links will appear here before launch.</p>
      </div>
    </footer>
  );
}
export const Page = ({ children, narrow, className }: { children: React.ReactNode; narrow?: boolean; className?: string }) => <div className={cx('mx-auto max-w-[1200px] px-4 pt-8 sm:px-8 sm:pt-12', className)}>{narrow ? <div className="max-w-2xl">{children}</div> : children}</div>;
export const Title = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => <div className="mb-9 max-w-3xl"><h1 className="text-[40px] leading-[1.05] sm:text-6xl">{children}</h1>{sub && <p className="mt-4 text-xl text-muted">{sub}</p>}</div>;
