'use client';
import { useId, useRef, useState, type ReactNode } from 'react';
import { Button, Notice, Textarea } from '../index';
import { messageOf } from './client';

/** A button that explains the effect and asks before acting. Can require a written reason. Stays open, with the message, if the action fails. */
export function ConfirmButton({ label, title, children, confirm, reason, reasonLabel = 'Reason', reasonHint = 'Saved in the audit log.', ready = true, variant = 'primary', size = 'md', disabled, onConfirm }: { label: string; title: string; children?: ReactNode; confirm: string; reason?: boolean; reasonLabel?: string; reasonHint?: string; /** False while the fields inside are not filled in. */ ready?: boolean; variant?: 'primary' | 'secondary' | 'danger' | 'quiet'; size?: 'sm' | 'md'; disabled?: boolean; onConfirm: (reason: string) => unknown }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  const [text, setText] = useState(''), [err, setErr] = useState(''), [failed, setFailed] = useState(''), [busy, setBusy] = useState(false);
  const clear = () => { setText(''); setErr(''); setFailed(''); }, close = () => { ref.current?.close(); clear(); };
  const act = async () => {
    if (reason && text.trim().length < 5) { setErr('Write a few words'); return; }
    setBusy(true); setFailed('');
    try { await onConfirm(text.trim()); close(); } catch (e) { setFailed(messageOf(e)); }
    setBusy(false);
  };
  return (
    <>
      <Button variant={variant} size={size} disabled={disabled} onClick={() => ref.current?.showModal()}>{label}</Button>
      <dialog ref={ref} aria-labelledby={id} onClose={clear} className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[28px] bg-white p-6 text-left font-sans text-base font-normal whitespace-normal text-ink backdrop:bg-pine/60 sm:p-8">
        <h2 id={id} className="text-3xl leading-tight">{title}</h2>
        {children && <div className="mt-2.5 text-muted">{children}</div>}
        {reason && <Textarea className="mt-5" label={reasonLabel} hint={reasonHint} value={text} error={err} onChange={(e) => setText(e.target.value)} />}
        {failed && <Notice tone="bad" className="mt-5">{failed}</Notice>}
        <div className="mt-7 flex flex-wrap justify-end gap-2.5"><Button variant="secondary" onClick={close}>Go back</Button><Button variant={variant === 'danger' ? 'danger' : 'primary'} disabled={busy || !ready} onClick={act}>{busy ? 'One moment' : confirm}</Button></div>
      </dialog>
    </>
  );
}
