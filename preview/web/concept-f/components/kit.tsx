// Concept F's versions of the shared parts. Everything not listed here comes from @simrayu/ui unchanged.
import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { cx } from '@simrayu/ui';
export { Badge, Check, Flag, Input, Logo, Mark, Notice, Rows, Select, Textarea, ToastProvider, cx, useToast } from '@simrayu/ui';

const variants = {
  primary: 'bg-pine text-white hover:bg-forest',
  secondary: 'border-2 border-pine bg-white text-pine hover:bg-lime',
  lime: 'bg-lime text-pine hover:bg-white',
  quiet: 'text-forest underline underline-offset-4 hover:no-underline',
} as const;
const sizes = { md: 'min-h-12 px-5', sm: 'min-h-10 px-3.5 text-[15px]', lg: 'min-h-14 px-7 text-lg' } as const;
interface Look { variant?: keyof typeof variants; size?: keyof typeof sizes }
const look = ({ variant = 'primary', size = 'md' }: Look, extra?: string) => cx('inline-flex items-center justify-center gap-2 rounded-card font-semibold transition-colors disabled:pointer-events-none disabled:opacity-45', variants[variant], sizes[size], extra);
export const Button = ({ variant, size, className, type = 'button', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & Look) => <button type={type} className={look({ variant, size }, className)} {...p} />;
export const ButtonLink = ({ variant, size, className, ...p }: ComponentProps<typeof Link> & Look) => <Link className={look({ variant, size }, className as string)} {...p} />;

export function Card({ className, children, as: As = 'div' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' | 'li' }) {
  return <As className={cx('rounded-card border-2 border-pine bg-white', className)}>{children}</As>;
}
export function Empty({ title, children, action, page }: { title: string; children?: ReactNode; action?: ReactNode; page?: boolean }) {
  const H = page ? 'h1' : 'h2';
  return <div className="py-2"><H className="text-3xl leading-tight sm:text-4xl">{title}</H>{children && <p className="mt-3 text-lg text-muted">{children}</p>}{action && <div className="mt-6">{action}</div>}</div>;
}
/** Tabs as one solid strip. Wraps on small screens. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return <div role="group" aria-label={label} className="flex rounded-card border-2 border-pine bg-white p-0.5">{options.map((o) => <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cx('min-h-10 flex-1 rounded-[3px] px-2 text-[15px] leading-tight font-semibold', value === o.value ? 'bg-pine text-white' : 'text-pine hover:bg-mint')}>{o.label}</button>)}</div>;
}
export const textLink = 'font-semibold text-forest underline underline-offset-4 hover:no-underline';
