'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import { cx } from './basics';
import { Logo, PrototypeBar } from './brand';
import { ToastProvider } from './toast';

export interface NavGroup { label: string; items: { href: string; label: string; icon: ReactNode; count?: number }[] }

/** Shared frame for Operations and the CMS. */
export function AppShell({ product, user, nav, banner, children }: { product: string; user: string; nav: NavGroup[]; banner: string; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); toggle.current?.focus(); } };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [open]);
  const active = (h: string) => (h === '/' ? path === '/' : path === h || path.startsWith(h + '/'));
  return (
    <ToastProvider>
      <a href="#main" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:absolute">Skip to content</a>
      <PrototypeBar>{banner}</PrototypeBar>
      <div className="lg:flex">
        <header className="on-dark sticky top-0 z-30 flex items-center justify-between bg-pine px-4 py-3 lg:hidden">
          <Link href="/" className="flex items-center gap-3 text-sm text-mint"><Logo reverse width={124} />{product}</Link>
          <button ref={toggle} type="button" aria-expanded={open} aria-controls="side" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)} className="grid size-11 place-items-center text-white">{open ? <X /> : <Menu />}</button>
        </header>
        <nav id="side" aria-label={product} className={cx('on-dark bg-pine text-white lg:sticky lg:top-0 lg:block lg:h-dvh lg:w-60 lg:shrink-0 lg:overflow-y-auto', open ? 'block' : 'hidden')}>
          <Link href="/" className="hidden px-6 pt-7 pb-5 lg:block"><Logo reverse width={140} /><span className="mt-1.5 block text-sm text-mint">{product}</span></Link>
          <div className="space-y-5 px-3 py-4">
            {nav.map((g) => (
              <div key={g.label}><p className="px-3 pb-1.5 text-[13px] text-mint/80">{g.label}</p>
                <ul>{g.items.map((i) => <li key={i.href}><Link href={i.href} aria-current={active(i.href) ? 'page' : undefined} className={cx('flex min-h-10 items-center gap-3 rounded-[10px] px-3 text-[15px]', active(i.href) ? 'bg-forest font-semibold text-white' : 'text-mint hover:bg-white/8 hover:text-white')}><span aria-hidden className="[&>svg]:size-[18px]">{i.icon}</span><span className="flex-1">{i.label}</span>{!!i.count && <span className="tnum rounded-full bg-lime px-2 text-[13px] font-bold text-pine">{i.count}</span>}</Link></li>)}</ul>
              </div>
            ))}
          </div>
          <p className="border-t border-white/15 px-6 py-4 text-sm text-mint">{user}</p>
        </nav>
        <main id="main" className="min-w-0 flex-1 px-4 py-7 sm:px-7 lg:px-10">{children}</main>
      </div>
    </ToastProvider>
  );
}
export function PageHead({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return <header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div className="max-w-2xl"><h1 className="text-[28px] leading-tight">{title}</h1>{children && <p className="mt-1 text-[15px] text-muted">{children}</p>}</div>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</header>;
}
