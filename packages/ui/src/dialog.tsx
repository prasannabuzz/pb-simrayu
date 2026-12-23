'use client';
import { useId, useRef, useState, type ReactNode } from 'react';
import { Button, Textarea } from './basics';

/** A button that explains the effect and asks before acting. Can require a written reason. */
export function ConfirmButton({ label, title, children, confirm, reason, variant = 'primary', size = 'md', disabled, onConfirm }: { label: string; title: string; children?: ReactNode; confirm: string; reason?: boolean; variant?: 'primary' | 'secondary' | 'danger' | 'quiet'; size?: 'sm' | 'md'; disabled?: boolean; onConfirm: (reason: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const close = () => { ref.current?.close(); setText(''); setErr(''); };
  return (
    <>
      <Button variant={variant} size={size} disabled={disabled} onClick={() => ref.current?.showModal()}>{label}</Button>
      <dialog ref={ref} aria-labelledby={id} onClose={() => { setText(''); setErr(''); }} className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-card bg-white p-6 text-left whitespace-normal text-ink backdrop:bg-ink/60">
        <h2 id={id} className="text-xl">{title}</h2>
        {children && <div className="mt-2 text-[15px] text-muted">{children}</div>}
        {reason && <Textarea className="mt-4" label="Reason" hint="Saved in the audit log." value={text} error={err} onChange={(e) => setText(e.target.value)} />}
        <div className="mt-6 flex flex-wrap justify-end gap-2"><Button variant="quiet" onClick={close}>Go back</Button><Button variant={variant === 'danger' ? 'danger' : 'primary'} onClick={() => { if (reason && text.trim().length < 5) { setErr('Write a short reason'); return; } onConfirm(text.trim()); close(); }}>{confirm}</Button></div>
      </dialog>
    </>
  );
}
