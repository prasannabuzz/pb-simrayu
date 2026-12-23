import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { AlertTriangle, CheckCircle2, CircleDashed, Info, XCircle } from 'lucide-react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

const variants = {
  primary: 'bg-forest text-white hover:bg-pine',
  secondary: 'bg-white text-pine border border-forest/30 hover:border-forest hover:bg-mist',
  lime: 'bg-lime text-pine hover:bg-white',
  quiet: 'text-forest hover:bg-mint/60',
  danger: 'bg-white text-danger border border-danger/40 hover:bg-danger-soft',
} as const;
const sizes = { md: 'min-h-11 px-5 text-[15px]', sm: 'min-h-9 px-3.5 text-sm', lg: 'min-h-13 px-7 text-base' } as const;
interface Look { variant?: keyof typeof variants; size?: keyof typeof sizes }
const look = ({ variant = 'primary', size = 'md' }: Look, extra?: string) =>
  cx('inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-colors disabled:opacity-45 disabled:pointer-events-none', variants[variant], sizes[size], extra);

export function Button({ variant, size, className, type = 'button', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & Look) {
  return <button type={type} className={look({ variant, size }, className)} {...p} />;
}
export function ButtonLink({ variant, size, className, ...p }: ComponentProps<typeof Link> & Look) {
  return <Link className={look({ variant, size }, className as string)} {...p} />;
}

export function Card({ className, children, as: As = 'div' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' | 'li' }) {
  return <As className={cx('rounded-card border border-mint bg-white', className)}>{children}</As>;
}

const control = 'w-full min-h-11 rounded-[10px] border border-forest/35 bg-white px-3.5 text-[15px] text-ink placeholder:text-muted hover:border-forest';
interface FieldProps { label: string; hint?: string; error?: string; className?: string }
function Wrap({ label, hint, error, className, children }: FieldProps & { children: ReactNode }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-sm font-semibold text-pine">{label}</span>
      {children}
      {hint && !error && <span className="mt-1.5 block text-[13px] text-muted">{hint}</span>}
      {error && <span role="alert" className="mt-1.5 block text-[13px] font-semibold text-danger">{error}</span>}
    </label>
  );
}
export const Input = ({ label, hint, error, className, ...p }: FieldProps & InputHTMLAttributes<HTMLInputElement>) => (
  <Wrap {...{ label, hint, error, className }}><input aria-invalid={!!error || undefined} className={cx(control, error && 'border-danger')} {...p} /></Wrap>
);
export const Select = ({ label, hint, error, className, children, ...p }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) => (
  <Wrap {...{ label, hint, error, className }}><select className={control} {...p}>{children}</select></Wrap>
);
export const Textarea = ({ label, hint, error, className, ...p }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <Wrap {...{ label, hint, error, className }}><textarea rows={4} className={cx(control, 'py-2.5')} {...p} /></Wrap>
);
export function Check({ label, ...p }: { label: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-[15px]"><input type="checkbox" className="size-5 shrink-0 accent-forest" {...p} /><span>{label}</span></label>;
}

export type Tone = 'good' | 'info' | 'warn' | 'bad' | 'neutral';
const tones: Record<Tone, [string, typeof Info]> = {
  good: ['bg-mint text-pine', CheckCircle2], info: ['bg-info-soft text-info', Info], warn: ['bg-warning-soft text-warning', CircleDashed],
  bad: ['bg-danger-soft text-danger', XCircle], neutral: ['bg-ink/8 text-ink', CircleDashed],
};
/** Status always carries an icon and a word, never colour alone. */
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  const [cls, Icon] = tones[tone];
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] leading-none font-semibold whitespace-nowrap', cls)}><Icon size={14} aria-hidden />{children}</span>;
}
export function Notice({ tone = 'info', title, children, className }: { tone?: Tone; title?: string; children?: ReactNode; className?: string }) {
  const Icon = tone === 'warn' ? AlertTriangle : tones[tone][1];
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={cx('flex gap-3 rounded-card p-4 text-[15px]', tones[tone][0], className)}>
      <Icon size={20} className="mt-0.5 shrink-0" aria-hidden />
      <div>{title && <p className="font-semibold">{title}</p>}{children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}</div>
    </div>
  );
}
export function Empty({ title, children, action, page }: { title: string; children?: ReactNode; action?: ReactNode; page?: boolean }) {
  const H = page ? 'h1' : 'h2';
  return <div className="rounded-card border border-dashed border-forest/30 bg-white px-6 py-12 text-center"><H className="text-xl">{title}</H>{children && <p className="mx-auto mt-2 max-w-md text-muted">{children}</p>}{action && <div className="mt-5">{action}</div>}</div>;
}
export function Rows({ items, className }: { items: [ReactNode, ReactNode][]; className?: string }) {
  return <dl className={cx('divide-y divide-mint', className)}>{items.map(([k, v], i) => <div key={i} className="flex justify-between gap-6 py-2.5 text-[15px]"><dt className="text-muted">{k}</dt><dd className="text-right font-medium text-ink [overflow-wrap:anywhere]">{v}</dd></div>)}</dl>;
}
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-full border border-forest/25 bg-white p-1">
      {options.map((o) => <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cx('min-h-9 rounded-full px-4 text-sm font-semibold whitespace-nowrap', value === o.value ? 'bg-pine text-white' : 'text-forest hover:bg-mist')}>{o.label}</button>)}
    </div>
  );
}
