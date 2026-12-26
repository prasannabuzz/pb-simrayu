'use client';
import { useId, useState } from 'react';
import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import { Check, CircleAlert, Eye, EyeOff, Info } from 'lucide-react';
import { cx } from './kit';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'id'> { label: string; icon: ReactNode; error?: string; good?: boolean; hint?: ReactNode; ref?: Ref<HTMLInputElement> }
/** A tall field with an icon, a tick once it is right, and its error directly underneath. A password field also gets a show and hide button.
 *  The inputs have no `name`, so nothing typed can end up in the address bar if the form is sent before the page is ready. */
export function Field({ label, icon, error, good, hint, type = 'text', ref, ...p }: Props) {
  const id = useId(), [shown, setShown] = useState(false), secret = type === 'password', note = !!(error || hint);
  return (
    <div>
      <div className="relative">
        <label className="group block">
          <span className="mb-2 block font-semibold text-charcoal">{label}</span>
          <span className={cx('flex min-h-14 items-center gap-3 rounded-[14px] border bg-white pl-4 transition-colors focus-within:outline-3 focus-within:outline-offset-2', error ? 'border-danger focus-within:outline-danger' : 'border-charcoal/50 hover:border-charcoal focus-within:border-charcoal focus-within:outline-charcoal', secret ? 'pr-14' : 'pr-4')}>
            <span aria-hidden className={cx('shrink-0 [&_svg]:size-[22px]', error ? 'text-danger' : 'text-stone group-focus-within:text-rhododendron')}>{icon}</span>
            <input ref={ref} type={secret && shown ? 'text' : type} aria-invalid={!!error} aria-describedby={note ? id : undefined} className="min-h-13 w-full min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-stone" {...p} />
            {good && !error && <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald/12 text-leaf"><Check size={15} strokeWidth={3} /></span>}
          </span>
        </label>
        {secret && <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => setShown(!shown)} className="absolute right-1.5 bottom-1.5 grid size-11 place-items-center rounded-[10px] text-rhododendron hover:bg-blush">{shown ? <EyeOff aria-hidden size={21} /> : <Eye aria-hidden size={21} />}</button>}
      </div>
      {note && <div id={id} className="mt-2 text-[15px]">{error ? <p className="flex items-start gap-2 font-medium text-danger"><CircleAlert aria-hidden size={18} className="mt-0.5 shrink-0" />{error}</p> : hint}</div>}
    </div>
  );
}

export const Aside = ({ children }: { children: ReactNode }) => <p className="mt-5 flex gap-3 rounded-[14px] bg-cream p-4 text-[15px] text-stone"><Info aria-hidden size={20} className="mt-0.5 shrink-0 text-rhododendron" /><span>{children}</span></p>;
/** The round icon that opens a result screen, such as Check your email. */
export const ResultIcon = ({ children, warn }: { children: ReactNode; warn?: boolean }) => <span aria-hidden className={cx('mb-5 grid size-14 place-items-center rounded-full', warn ? 'bg-warning-soft text-warning' : 'bg-emerald/12 text-leaf')}>{children}</span>;

const bars = ['h-1.5', 'h-2.5', 'h-3.5', 'h-4.5'];
export const MIN = 8;
/** The logo's signal bars fill up as the password gets long enough. It measures length only, so it makes no claim about strength. */
export function LengthBars({ length }: { length: number }) {
  const left = MIN - length;
  return <span className="flex items-end gap-2.5 text-stone"><span aria-hidden className="flex h-5 items-end gap-1 pb-0.5">{bars.map((h, i) => <span key={h} className={cx('w-1.5 rounded-sm transition-colors', h, length >= (i + 1) * 2 ? 'bg-emerald' : 'bg-charcoal/20')} />)}</span><span>{!length ? `Use at least ${MIN} characters` : left > 0 ? `${left} more ${left === 1 ? 'character' : 'characters'} needed` : 'Long enough'}</span></span>;
}
