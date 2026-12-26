// Concept K's versions of the shared parts. Everything not listed here comes from @simrayu/ui unchanged.
import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Badge as BaseBadge, Notice as BaseNotice, cx } from '@simrayu/ui';
export { Check, Flag, Input, Logo, Mark, Rows, Textarea, ToastProvider, cx, useToast } from '@simrayu/ui';

const variants = {
  primary: 'bg-rhododendron text-white hover:bg-charcoal',
  secondary: 'border border-charcoal/40 bg-white text-charcoal hover:border-charcoal hover:bg-blush',
  bold: 'bg-rhododendron text-white hover:bg-white hover:text-charcoal',
  quiet: 'text-rhododendron underline underline-offset-4 hover:no-underline',
} as const;
const sizes = { md: 'min-h-12 px-6', sm: 'min-h-10 px-4 text-[15px]', lg: 'min-h-13 px-7 text-lg' } as const;
interface Look { variant?: keyof typeof variants; size?: keyof typeof sizes }
const look = ({ variant = 'primary', size = 'md' }: Look, extra?: string) => cx('inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:pointer-events-none disabled:opacity-45', variants[variant], sizes[size], extra);
export const Button = ({ variant, size, className, type = 'button', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & Look) => <button type={type} className={look({ variant, size }, className)} {...p} />;
export const ButtonLink = ({ variant, size, className, ...p }: ComponentProps<typeof Link> & Look) => <Link className={look({ variant, size }, className as string)} {...p} />;

export function Card({ className, children, as: As = 'div' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' | 'li' }) {
  return <As className={cx('rounded-card bg-white p-5 shadow-soft sm:p-8', className)}>{children}</As>;
}
export function Empty({ title, children, action, page }: { title: string; children?: ReactNode; action?: ReactNode; page?: boolean }) {
  const H = page ? 'h1' : 'h2';
  return <Card className="text-center"><H className="text-3xl leading-tight sm:text-4xl">{title}</H>{children && <p className="mx-auto mt-3 max-w-lg text-lg text-stone">{children}</p>}{action && <div className="mt-6 flex justify-center">{action}</div>}</Card>;
}
/** A pale track with the chosen option filled in. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return <div role="group" aria-label={label} className="flex rounded-full bg-blush p-1.5">{options.map((o) => <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cx('min-h-10 flex-1 rounded-full px-2 text-[15px] sm:px-4 leading-tight font-semibold', value === o.value ? 'bg-charcoal text-white' : 'text-charcoal hover:bg-white')}>{o.label}</button>)}</div>;
}
/** Underlined tabs across the full width. */
export function Lines<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string; icon?: ReactNode }[]; onChange: (v: T) => void }) {
  return <div role="group" aria-label={label} className="flex border-b border-charcoal/50">{options.map((o) => <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cx('-mb-px flex min-h-13 flex-1 items-center justify-center gap-2 border-b-4 px-1 font-display text-base font-bold text-charcoal max-sm:flex-col max-sm:gap-1 max-sm:py-2 sm:text-xl', value === o.value ? 'border-charcoal' : 'border-transparent hover:border-charcoal/30')}>{o.icon}{o.label}</button>)}</div>;
}
export const textLink = 'font-semibold text-rhododendron underline underline-offset-4 hover:no-underline';
/** The leaf from the logo, used as a pointer to the suggested plan. */
export const Leaf = ({ className }: { className?: string }) => <svg aria-hidden viewBox="0 0 316 1060" className={className}><path d="M243 0C100 165 0 430 0 740c0 115 15 225 42 320 175-90 274-330 274-610C316 290 290 140 243 0Z" fill="#01924f" /><path d="M212 133C140 390 95 660 74 945" fill="none" stroke="#fff" strokeWidth="26" strokeLinecap="round" /></svg>;
/** Good news is green here, because Blush alone would not say "done". */
const good = 'bg-emerald/12! text-leaf!';
export const Badge = (p: ComponentProps<typeof BaseBadge>) => p.tone === 'good' ? <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] leading-none font-semibold whitespace-nowrap', good)}><CheckCircle2 size={14} aria-hidden />{p.children}</span> : <BaseBadge {...p} />;
export const Notice = ({ className, ...p }: ComponentProps<typeof BaseNotice>) => <BaseNotice className={cx(p.tone === 'good' && good, className)} {...p} />;
