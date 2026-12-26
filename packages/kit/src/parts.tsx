// The chosen design's own parts, shared by the website, Operations and the CMS. The designs in the preview folder don't use them.
import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Badge as BaseBadge, Notice as BaseNotice, cx } from '@simrayu/ui';
export { Check, Flag, Input, Logo, Mark, Rows, Textarea, ToastProvider, cx, useToast } from '@simrayu/ui';

const variants = {
  primary: 'bg-forest text-white hover:bg-pine',
  secondary: 'border border-pine/40 bg-white text-pine hover:border-pine hover:bg-mint',
  lime: 'bg-buy text-on-buy hover:bg-white hover:text-pine',
  quiet: 'text-forest underline underline-offset-4 hover:no-underline',
  danger: 'border border-danger/50 bg-white text-danger hover:border-danger hover:bg-danger-soft',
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
  return <Card className="text-center"><H className="text-3xl leading-tight sm:text-4xl">{title}</H>{children && <p className="mx-auto mt-3 max-w-lg text-lg text-muted">{children}</p>}{action && <div className="mt-6 flex justify-center">{action}</div>}</Card>;
}
/** A pale track with the chosen option filled in. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return <div role="group" aria-label={label} className="flex rounded-full bg-mint p-1.5">{options.map((o) => <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cx('min-h-10 flex-1 rounded-full px-2 text-[15px] sm:px-4 leading-tight font-semibold', value === o.value ? 'bg-pine text-white' : 'text-pine hover:bg-white')}>{o.label}</button>)}</div>;
}
/** Underlined tabs across the full width. */
export function Lines<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string; icon?: ReactNode }[]; onChange: (v: T) => void }) {
  return <div role="group" aria-label={label} className="flex border-b border-pine/50">{options.map((o) => <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cx('-mb-px flex min-h-13 flex-1 items-center justify-center gap-2 border-b-4 px-1 font-display text-base font-bold text-pine max-sm:flex-col max-sm:gap-1 max-sm:py-2 sm:text-xl', value === o.value ? 'border-pine' : 'border-transparent hover:border-pine/30')}>{o.icon}{o.label}</button>)}</div>;
}
export const textLink = 'font-semibold text-forest underline underline-offset-4 hover:no-underline';
/** The leaf from the logo, used as a pointer to the suggested plan. */
export const Leaf = ({ className }: { className?: string }) => <svg aria-hidden viewBox="0 0 316 1060" className={className}><path d="M243 0C100 165 0 430 0 740c0 115 15 225 42 320 175-90 274-330 274-610C316 290 290 140 243 0Z" fill="#01924f" /><path d="M212 133C140 390 95 660 74 945" fill="none" stroke="#fff" strokeWidth="26" strokeLinecap="round" /></svg>;
/** Good news has its own colours, because in some themes the panel colour alone would not say "done". */
export const Badge = (p: ComponentProps<typeof BaseBadge>) => p.tone === 'good' ? <span className="inline-flex items-center gap-1.5 rounded-full bg-good-soft px-2.5 py-1 text-[13px] leading-none font-semibold whitespace-nowrap text-on-good-soft"><CheckCircle2 size={14} aria-hidden />{p.children}</span> : <BaseBadge {...p} />;
export const Notice = ({ className, ...p }: ComponentProps<typeof BaseNotice>) => <BaseNotice className={cx(p.tone === 'good' && 'bg-good-soft! text-on-good-soft!', className)} {...p} />;
