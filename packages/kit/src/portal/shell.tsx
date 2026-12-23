'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Menu, Search, UserRound, X } from 'lucide-react';
import { Logo, ToastProvider, cx } from '../index';

export interface NavItem { href: string; label: string; icon: ReactNode; count?: number; /** Shorter name for the phone's tab bar. Four items have one. */ tab?: string }
export interface NavGroup { label: string; items: NavItem[] }
export interface Hit { href: string; label: string; note?: string }

/** The website's search box, pointed at what staff look for. Pages are always included. */
function Finder({ label, hits }: { label: string; hits: (q: string) => Hit[] }) {
  const router = useRouter(), id = useId(), box = useRef<HTMLFormElement>(null);
  const [q, setQ] = useState(''), [at, setAt] = useState(0), [open, setOpen] = useState(false);
  const text = q.trim().toLowerCase(), list = text ? hits(text).slice(0, 7) : [], show = open && !!text;
  useEffect(() => { if (!open) return; const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('pointerdown', away); return () => document.removeEventListener('pointerdown', away); }, [open]);
  const go = (h?: Hit) => { if (!h) return; setQ(''); setOpen(false); router.push(h.href); };
  return (
    <form ref={box} role="search" aria-label={label} className="relative w-full" onSubmit={(e) => { e.preventDefault(); go(list[at]); }} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <label className="flex min-h-12 items-center gap-3 rounded-full border border-pine/40 bg-white pr-5 pl-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-emerald"><Search size={21} aria-hidden className="shrink-0 text-pine" />
        <input role="combobox" aria-label={label} placeholder={label} aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={show && list[at] ? `${id}-${at}` : undefined} autoComplete="off" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }}
          onKeyDown={(e) => { const n = Math.max(1, list.length); if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % n); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at - 1 + n) % n); } else if (e.key === 'Escape') setOpen(false); }} className="min-w-0 flex-1 bg-transparent font-semibold text-ellipsis outline-none placeholder:text-pine" /></label>
      <div className={cx('absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-[16px] bg-white shadow-[0_10px_34px_rgb(0_53_34/0.2)]', !show && 'hidden')}>
        <ul id={id} role="listbox" aria-label="Results">{list.map((h, i) => <li key={h.href + h.label} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); go(h); }} className={cx('flex min-h-12 cursor-pointer items-center gap-4 px-5 py-2', i === at && 'bg-mint')}><span className="min-w-0 flex-1 font-semibold">{h.label}</span>{h.note && <span className="max-w-[55%] truncate text-sm text-muted">{h.note}</span>}</li>)}</ul>
        {!list.length && <p className="px-5 py-4 text-muted">Nothing found for “{q.trim()}”.</p>}
      </div>
    </form>
  );
}
const Count = ({ n }: { n?: number }) => (n ? <span className="tnum rounded-full bg-lime px-2 text-[13px] leading-5 font-bold text-pine">{n}</span> : null);
/** Loose shapes down the right edge, where the page has a margin. Hidden on phones and tablets, as on the website. */
const shapes = ['top-[96px] -right-8 h-32 w-16 -rotate-35 rounded-t-full bg-lime/25', 'top-[430px] -right-10 size-24 rounded-full bg-mint', 'top-[820px] -right-9 size-18 rotate-45 bg-lime/30', 'top-[1240px] -right-6 h-32 w-14 rotate-12 rounded-tr-full bg-mint', 'top-[1700px] -right-10 size-24 rounded-full bg-lime/25'];

/** Shared frame for Operations and the CMS: the website's light top bar and search, with the longer menu down the side.
 *  Phones get the website's tab bar and side panel instead. */
export function AppShell({ product, user, nav, banner, search, children }: { product: string; user: string; nav: NavGroup[]; banner: string; search: { label: string; hits: (q: string) => Hit[] }; children: ReactNode }) {
  const path = usePathname(), menu = useRef<HTMLDialogElement>(null), close = () => menu.current?.close();
  const items = nav.flatMap((g) => g.items), active = (h: string) => (h === '/' ? path === '/' : path === h || path.startsWith(h + '/'));
  const hits = (q: string) => [...items.filter((i) => i.label.toLowerCase().includes(q)).map((i) => ({ href: i.href, label: i.label, note: 'Page' })), ...search.hits(q)];
  const menuButton = (cls: string) => <button type="button" aria-haspopup="dialog" aria-label="Open the menu" onClick={() => menu.current?.showModal()} className={cx('min-h-11 shrink-0 items-center gap-2 rounded-full px-2.5 font-semibold text-pine hover:bg-mint', cls)}><span className="max-sm:sr-only">Menu</span><Menu aria-hidden /></button>;
  const links = (after?: () => void, big?: boolean) => nav.map((g) => (
    <div key={g.label}><p className="px-4 pb-1.5 text-sm font-semibold text-muted">{g.label}</p>
      <ul className={big ? 'overflow-hidden rounded-[14px] bg-white shadow-soft' : 'space-y-0.5'}>{g.items.map((i) => <li key={i.href}><Link href={i.href} onClick={after} aria-current={active(i.href) ? 'page' : undefined} className={cx('flex items-center gap-3 px-4 font-semibold text-pine', big ? 'min-h-12 text-base' : 'min-h-10 rounded-full text-[15px]', active(i.href) ? 'bg-mint' : 'hover:bg-mint/55')}><span aria-hidden className="text-forest [&>svg]:size-[19px]">{i.icon}</span><span className="flex-1">{i.label}</span><Count n={i.count} /></Link></li>)}</ul>
    </div>
  ));
  return (
    <ToastProvider>
      <a href="#main" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:absolute">Skip to content</a>
      <div className="relative isolate">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden max-lg:hidden">{shapes.map((s) => <span key={s} className={`absolute ${s}`} />)}</div>
        <aside aria-label="Prototype notice" className="flex min-h-10 items-center justify-center bg-lime px-4 py-1 text-center text-[13px] font-semibold text-pine">{banner}</aside>
        <header className="sticky -top-14 z-40 bg-mist max-lg:shadow-soft lg:top-0 lg:border-b lg:border-pine/15">
          <div className="flex flex-wrap items-center gap-x-4 px-4 pb-2.5 sm:px-8 lg:h-19 lg:flex-nowrap lg:px-7 lg:pb-0">
            <Link href="/" aria-label={`SIMrayu ${product}, front page`} className="flex h-16 shrink-0 items-center gap-3.5 lg:w-60"><Logo width={132} /><span className="border-l border-pine/30 pl-3.5 text-[15px] font-semibold text-pine">{product}</span></Link>
            <div className="flex w-full items-center gap-2 max-lg:order-last lg:max-w-[480px]"><Finder label={search.label} hits={hits} />{menuButton('-mr-1.5 flex lg:hidden')}</div>
            <p className="ml-auto flex items-center gap-2.5 text-[15px] font-semibold text-pine"><span aria-hidden className="grid size-10 place-items-center rounded-full bg-mint text-forest"><UserRound size={20} /></span><span className="max-sm:sr-only">{user}</span></p>
          </div>
        </header>
        <div className="lg:flex">
          <nav aria-label={product} className="hidden shrink-0 space-y-6 overflow-y-auto px-3 py-7 lg:sticky lg:top-19 lg:block lg:h-[calc(100dvh-4.75rem)] lg:w-64">{links()}</nav>
          <main id="main" className="mx-auto min-h-[70svh] w-full max-w-[1320px] min-w-0 flex-1 px-4 pt-8 pb-28 sm:px-8 lg:pt-10 lg:pr-14 lg:pl-6">{children}</main>
        </div>
      </div>
      <dialog ref={menu} aria-label="Menu" onClick={(e) => { if (e.target === e.currentTarget) close(); }} className="m-0 ml-auto h-dvh max-h-none w-[min(24rem,100vw)] max-w-none bg-mist text-pine backdrop:bg-pine/60">
        <div className="p-5"><div className="flex items-center justify-between"><strong className="font-display text-2xl font-extrabold">{product}</strong><button type="button" aria-label="Close menu" onClick={close} className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-mint"><X aria-hidden /></button></div><nav aria-label="Menu" className="mt-5 space-y-6">{links(close, true)}</nav></div>
      </dialog>
      <nav aria-label={`${product}, phone`} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-mint bg-white pb-[env(safe-area-inset-bottom)] md:hidden">{items.filter((i) => i.tab).map((i) => { const on = active(i.href); return <Link key={i.href} href={i.href} aria-current={on ? 'page' : undefined} className={cx('flex h-[59px] flex-col items-center justify-center gap-1 text-xs font-semibold', on ? 'text-pine' : 'text-muted')}><span className={cx('relative grid h-7 w-14 place-items-center rounded-full [&>svg]:size-[21px]', on && 'bg-mint')}>{i.icon}{!!i.count && <span className="tnum absolute -top-1 right-0 rounded-full bg-lime px-1.5 text-[11px] leading-4 font-bold text-pine">{i.count}</span>}</span>{i.tab}</Link>; })}</nav>
    </ToastProvider>
  );
}
