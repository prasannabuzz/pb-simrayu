'use client';
import { useId, useRef, useState, type ReactNode } from 'react';
import { Button, Textarea } from '../index';

/** A button that explains the effect and asks before acting. Can require a written reason. */
export function ConfirmButton({ label, title, children, confirm, reason, variant = 'primary', size = 'md', disabled, onConfirm }: { label: string; title: string; children?: ReactNode; confirm: string; reason?: boolean; variant?: 'primary' | 'secondary' | 'danger' | 'quiet'; size?: 'sm' | 'md'; disabled?: boolean; onConfirm: (reason: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  const [text, setText] = useState(''), [err, setErr] = useState('');
  const clear = () => { setText(''); setErr(''); }, close = () => { ref.current?.close(); clear(); };
  const act = () => { if (reason && text.trim().length < 5) { setErr('Write a short reason'); return; } onConfirm(text.trim()); close(); };
  return (
    <>
      <Button variant={variant} size={size} disabled={disabled} onClick={() => ref.current?.showModal()}>{label}</Button>
      <dialog ref={ref} aria-labelledby={id} onClose={clear} className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[28px] bg-white p-6 text-left font-sans text-base font-normal whitespace-normal text-ink backdrop:bg-pine/60 sm:p-8">
        <h2 id={id} className="text-3xl leading-tight">{title}</h2>
        {children && <div className="mt-2.5 text-muted">{children}</div>}
        {reason && <Textarea className="mt-5" label="Reason" hint="Saved in the audit log." value={text} error={err} onChange={(e) => setText(e.target.value)} />}
        <div className="mt-7 flex flex-wrap justify-end gap-2.5"><Button variant="secondary" onClick={close}>Go back</Button><Button variant={variant === 'danger' ? 'danger' : 'primary'} onClick={act}>{confirm}</Button></div>
      </dialog>
    </>
  );
}
