'use client';
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';
import { destinations, fromPrice } from '@simrayu/mock-data';
import { PlaceMark } from './bits';
import { cx } from './kit';
import { useStore } from '@/lib/store';

export interface Option { value: string; label: string; group?: string; mark?: ReactNode; note?: string }
interface Base { label: string; value: string; options: Option[]; onChange: (v: string) => void }

/** SIMrayu's own dropdown: a panel beside the field, or a sheet from the bottom on a phone.
 *  Focus stays on the button, so the arrow keys, typing a name, Enter, Escape and Tab work as they do in a system one. */
function Dropdown({ label, labelledBy, value, options, onChange, className, disabled, children }: Base & { labelledBy?: string; className?: string; disabled?: boolean; children: (open: boolean) => ReactNode }) {
  const id = useId(), button = useRef<HTMLButtonElement>(null), layer = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 }), byMouse = useRef(false);
  const [open, setOpen] = useState<'' | 'panel' | 'sheet'>(''), [at, setAt] = useState(0);
  const chosen = options.findIndex((o) => o.value === value), close = () => setOpen('');
  const show = (start = Math.max(0, chosen)) => { byMouse.current = false; setAt(start); setOpen(matchMedia('(max-width: 639px)').matches ? 'sheet' : 'panel'); button.current?.focus(); };
  const pick = (i: number) => { const o = options[i]; close(); button.current?.focus(); if (o && o.value !== value) onChange(o.value); };

  useLayoutEffect(() => {
    if (!open) return;
    const el = layer.current!, btn = button.current!;
    el.showPopover?.(); // above everything else, so no card or bar can cut it off
    const place = () => {
      if (open === 'sheet') return;
      const b = btn.getBoundingClientRect(), gap = 8, below = innerHeight - b.bottom - gap * 2, above = b.top - gap * 2;
      const w = Math.min(Math.max(b.width, options.some((o) => o.mark) ? 370 : 272), innerWidth - gap * 2);
      el.style.width = `${w}px`; el.style.left = `${Math.max(gap, Math.min(b.left, innerWidth - w - gap))}px`;
      const need = Math.min(list.current!.scrollHeight + 2, 380), up = below < need && above > below;
      list.current!.style.maxHeight = `${Math.max(120, Math.min(380, up ? above : below))}px`;
      el.style.top = up ? 'auto' : `${b.bottom + gap}px`; el.style.bottom = up ? `${innerHeight - b.top + gap}px` : 'auto';
      if (b.bottom < 0 || b.top > innerHeight) setOpen('');
    };
    place();
    const box = list.current!, now = box.querySelector<HTMLElement>(`[data-i="${at}"]`); // start with the current choice in the middle
    if (now) box.scrollTop += now.getBoundingClientRect().top - box.getBoundingClientRect().top - (box.clientHeight - now.offsetHeight) / 2;
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!el.contains(t) && !btn.contains(t)) setOpen(''); };
    const width = innerWidth, resize = () => (innerWidth === width ? place() : setOpen(''));
    document.addEventListener('pointerdown', away); addEventListener('scroll', place, { passive: true }); addEventListener('resize', resize);
    const was = document.body.style.overflow; if (open === 'sheet') document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('pointerdown', away); removeEventListener('scroll', place); removeEventListener('resize', resize); document.body.style.overflow = was; };
  }, [open]);
  // Keep the highlighted choice in view, without moving the page.
  useLayoutEffect(() => {
    const box = list.current, el = box?.querySelector<HTMLElement>(`[data-i="${at}"]`);
    if (!open || !box || !el || byMouse.current) return;
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (r.top < b.top + 40) box.scrollTop -= b.top + 40 - r.top; else if (r.bottom > b.bottom - 8) box.scrollTop += r.bottom - b.bottom + 8;
  }, [open, at]);
  useEffect(() => { if (disabled) setOpen(''); }, [disabled]);

  const find = (key: string) => {
    const now = Date.now(), s = typed.current; s.text = now - s.at > 700 ? key : s.text + key; s.at = now;
    const same = [...s.text].every((c) => c === s.text[0]), text = same ? s.text[0] : s.text, from = (open ? at : Math.max(0, chosen)) + (same ? 1 : 0);
    const i = options.findIndex((_, n) => options[(from + n) % options.length].label.toLowerCase().startsWith(text));
    return i < 0 ? -1 : (from + i) % options.length;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey) return;
    const last = options.length - 1, move = (i: number) => { e.preventDefault(); byMouse.current = false; setAt(Math.max(0, Math.min(last, i))); };
    const letter = e.key.length === 1 && (e.key !== ' ' || (typed.current.text && Date.now() - typed.current.at < 700));
    if (letter) { e.preventDefault(); const i = find(e.key.toLowerCase()); if (!open) show(i < 0 ? undefined : i); else if (i >= 0) move(i); return; }
    if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); } return; }
    if (e.key === 'ArrowDown') e.altKey ? e.preventDefault() : move(at + 1);
    else if (e.key === 'ArrowUp') { if (e.altKey) { e.preventDefault(); pick(at); } else move(at - 1); }
    else if (e.key === 'Home') move(0); else if (e.key === 'End') move(last);
    else if (e.key === 'PageDown') move(at + 8); else if (e.key === 'PageUp') move(at - 8);
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(at); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Tab') { close(); if (options[at] && options[at].value !== value) onChange(options[at].value); }
  };

  const groups = [...new Set(options.map((o) => o.group))], sheet = open === 'sheet';
  const row = (o: Option, i: number) => (
    <div key={o.value} id={`${id}-${i}`} data-i={i} role="option" aria-selected={i === chosen} onPointerMove={() => { if (at !== i) { byMouse.current = true; setAt(i); } }} onClick={() => pick(i)}
      className={cx('flex cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2 text-base text-ink', sheet ? 'min-h-13' : 'min-h-11', i === at && 'bg-blush', i === chosen && 'font-semibold text-charcoal')}>
      {o.mark}<span className="min-w-0 flex-1 leading-tight">{o.label}</span>{o.note && <span className="tnum shrink-0 text-sm font-normal text-stone">{o.note}</span>}<Check aria-hidden size={19} strokeWidth={2.75} className={cx('shrink-0 text-rhododendron', i !== chosen && 'invisible')} />
    </div>
  );
  return (
    <>
      <button ref={button} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={!!open} aria-controls={open ? `${id}-list` : undefined} aria-activedescendant={open ? `${id}-${at}` : undefined} aria-label={labelledBy ? undefined : label} aria-labelledby={labelledBy} disabled={disabled} className={className}
        onClick={() => (open ? close() : show())} onKeyDown={onKeyDown} onBlur={(e) => { if (e.relatedTarget && !layer.current?.contains(e.relatedTarget)) close(); }}>{children(!!open)}</button>
      {open && createPortal(
        // Pressing inside must not take focus away from the button.
        <div ref={layer} popover="manual" onMouseDown={(e) => e.preventDefault()} onClick={(e) => { if (e.target === e.currentTarget) close(); }}
          className={cx('fixed z-50 m-0 border-0 p-0 text-left font-sans text-ink', sheet ? 'inset-0 flex size-full max-h-none max-w-none flex-col justify-end bg-charcoal/55' : 'dropdown-in inset-auto overflow-hidden rounded-[16px] bg-white shadow-[0_10px_34px_rgb(30_33_38/0.22)]')}>
          <div className={sheet ? 'sheet-in overflow-hidden rounded-t-[28px] bg-white pb-[env(safe-area-inset-bottom)]' : undefined}>
            {sheet && <div className="flex items-center justify-between pt-3 pr-3 pl-6"><strong className="font-display text-2xl font-extrabold text-charcoal">{label}</strong><button type="button" tabIndex={-1} aria-label="Close" onClick={() => { close(); button.current?.focus(); }} className="grid size-11 place-items-center rounded-full text-charcoal hover:bg-blush"><X aria-hidden /></button></div>}
            <div ref={list} id={`${id}-list`} role="listbox" aria-label={label} className={cx('overflow-y-auto overscroll-contain', sheet ? 'max-h-[65dvh] px-3 pt-1 pb-4' : 'p-1.5')}>
              {groups.map((g, n) => g ? <div key={g} role="group" aria-labelledby={`${id}-g${n}`}><div id={`${id}-g${n}`} className={cx('px-3 pb-1 text-sm font-semibold text-stone', n ? 'mt-2 border-t border-blush pt-3' : 'pt-2')}>{g}</div>{options.map((o, i) => o.group === g && row(o, i))}</div> : options.map((o, i) => !o.group && row(o, i)))}
            </div>
          </div>
        </div>, document.querySelector('main') ?? document.body)}
    </>
  );
}

/** A form field with its label above. */
export function Select({ label, className, control = 'min-h-11 rounded-[10px] border-rhododendron/35 px-3.5 text-[15px]', labelClass = 'text-sm', placeholder = 'Choose', disabled, ...p }: Base & { className?: string; control?: string; labelClass?: string; placeholder?: string; disabled?: boolean }) {
  const id = useId(), now = p.options.find((o) => o.value === p.value);
  return (
    <div className={className}>
      <span id={id} className={cx('mb-1.5 block font-semibold text-charcoal', labelClass)}>{label}</span>
      <Dropdown {...p} label={label} labelledBy={id} disabled={disabled} className={cx('flex w-full items-center gap-3 border bg-white text-left text-ink hover:border-rhododendron disabled:border-charcoal/25 disabled:bg-cream disabled:text-stone', control)}>
        {(open) => <>{now?.mark}<span className={cx('min-w-0 flex-1 truncate', !now && 'text-stone')}>{now?.label ?? placeholder}</span><ChevronDown aria-hidden size={20} className={cx('shrink-0 transition-transform', disabled ? 'text-stone' : 'text-rhododendron', open && 'rotate-180')} /></>}
      </Dropdown>
    </div>
  );
}
const line = 'underline decoration-rose decoration-[0.09em] underline-offset-[0.14em]';
/** An underlined word inside a sentence that opens the same dropdown. */
export function Word({ end, ...p }: Base & { end?: string }) {
  const words = p.options.find((o) => o.value === p.value)!.label.split(' '), last = words.pop();
  return (
    <Dropdown {...p} className="relative inline-block max-w-full rounded-[10px] text-left text-rhododendron hover:bg-blush aria-expanded:bg-blush">
      {(open) => <><span className={line}>{words.map((w) => w + ' ').join('')}</span><span className="whitespace-nowrap"><span className={line}>{last}</span><ChevronDown aria-hidden className={cx('inline size-[0.55em] transition-transform', open && 'rotate-180')} strokeWidth={3} />{end && <span aria-hidden className="text-charcoal">{end}</span>}</span></>}
    </Dropdown>
  );
}
/** Every place with its flag and lowest price, countries first. */
export function usePlaceOptions(): Option[] {
  const { money } = useStore();
  return [...destinations].sort((a, b) => Number(a.kind !== 'country') - Number(b.kind !== 'country') || a.name.localeCompare(b.name)).map((d) => ({ value: d.slug, label: d.name, group: d.kind === 'country' ? 'Countries' : 'More than one country', mark: <PlaceMark d={d} size={26} />, note: `from ${money(fromPrice(d.slug))}` }));
}
