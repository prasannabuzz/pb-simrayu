import type { ReactNode } from 'react';
import { cx } from '../index';

/** A white card with no padding of its own, because tables and lists run to its edges. */
export function Card({ className, children, as: As = 'div' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' | 'li' }) {
  return <As className={cx('rounded-card bg-white shadow-soft', className)}>{children}</As>;
}
/** The dark panel the website uses for its suggested plan. One on a page, for the number that matters most. */
export const Panel = ({ className, children }: { className?: string; children: ReactNode }) => <section className={cx('on-dark rounded-[24px] bg-pine p-6 text-white sm:p-8', className)}>{children}</section>;
export function Empty({ title, children, action, page }: { title: string; children?: ReactNode; action?: ReactNode; page?: boolean }) {
  const H = page ? 'h1' : 'h3';
  return <Card className="px-6 py-10 text-center"><H className={page ? 'text-4xl' : 'text-2xl'}>{title}</H>{children && <p className="mx-auto mt-2 max-w-md text-muted">{children}</p>}{action && <div className="mt-6 flex justify-center">{action}</div>}</Card>;
}
export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return <Card className="p-5 sm:p-6"><p className="font-semibold text-pine">{label}</p><p className="mt-1 font-display text-3xl leading-tight font-extrabold tracking-tight text-pine">{value}</p>{note && <p className="mt-1 text-[15px] text-muted">{note}</p>}</Card>;
}
export function PageHead({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return <header className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-5"><div className="max-w-2xl min-w-0"><h1 className="text-4xl leading-[1.08] [overflow-wrap:anywhere] sm:text-[44px]">{title}</h1>{children && <p className="mt-2.5 text-[17px] text-muted">{children}</p>}</div>{actions && <div className="flex flex-wrap items-center gap-2.5 [&_[role=group]>button]:flex-auto [&_[role=group]>button]:whitespace-nowrap">{actions}</div>}</header>;
}
