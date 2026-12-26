// Concept B's versions of the shared parts. Everything not listed here comes from @simrayu/ui unchanged.
import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { cx } from '@simrayu/ui';
export { Badge, Check, Flag, Input, Logo, Mark, Notice, Rows, Select, Textarea, ToastProvider, cx, useToast } from '@simrayu/ui';

const variants = {
  primary: 'bg-forest text-white hover:bg-pine',
  secondary: 'bg-mint text-pine hover:bg-lime',
  lime: 'bg-lime text-pine hover:bg-white',
  quiet: 'text-forest underline underline-offset-4 hover:no-underline',
} as const;
const sizes = { md: 'min-h-12 px-5', sm: 'min-h-10 px-3.5 text-[15px]', lg: 'min-h-14 px-7 text-lg' } as const;
interface Look { variant?: keyof typeof variants; size?: keyof typeof sizes }
const look = ({ variant = 'primary', size = 'md' }: Look, extra?: string) => cx('inline-flex items-center justify-center gap-2 rounded-card font-semibold transition-colors disabled:pointer-events-none disabled:opacity-45', variants[variant], sizes[size], extra);
export const Button = ({ variant, size, className, type = 'button', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & Look) => <button type={type} className={look({ variant, size }, className)} {...p} />;
export const ButtonLink = ({ variant, size, className, ...p }: ComponentProps<typeof Link> & Look) => <Link className={look({ variant, size }, className as string)} {...p} />;

export function Card({ className, children, as: As = 'div' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' | 'li' }) {
  return <As className={cx('rounded-card bg-mist', className)}>{children}</As>;
}
export function Empty({ title, children, action, page }: { title: string; children?: ReactNode; action?: ReactNode; page?: boolean }) {
  const H = page ? 'h1' : 'h2';
  return <div className="max-w-xl py-6"><H className="text-4xl leading-tight">{title}</H>{children && <p className="mt-3 text-lg text-muted">{children}</p>}{action && <div className="mt-6">{action}</div>}</div>;
}
/** Tabs drawn as underlined words. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-x-6 border-b border-mint">{options.map((o) => <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cx('-mb-px min-h-11 border-b-4 font-semibold', value === o.value ? 'border-emerald text-pine' : 'border-transparent text-muted hover:text-pine')}>{o.label}</button>)}</div>;
}
/** The leaf from the logo, used as a pointer to the suggested plan. */
export const Leaf = ({ className }: { className?: string }) => <svg aria-hidden viewBox="0 0 316 1060" className={className}><path d="M243 0C100 165 0 430 0 740c0 115 15 225 42 320 175-90 274-330 274-610C316 290 290 140 243 0Z" fill="#01924f" /><path d="M212 133C140 390 95 660 74 945" fill="none" stroke="#fff" strokeWidth="26" strokeLinecap="round" /></svg>;
