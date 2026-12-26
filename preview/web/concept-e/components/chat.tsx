'use client';
import Link from 'next/link';
import { useEffect, useRef, type ReactNode } from 'react';
import { Mark, cx } from './kit';

// Set once the customer has answered something, so focus moves to the next question but never on first arrival.
let talking = false;
export const answered = () => { talking = true; };

export const Us = ({ children, wide }: { children: ReactNode; wide?: boolean | 'full' }) => <li className={cx('say w-fit max-w-[92%] self-start rounded-[20px] rounded-bl-[4px] bg-white px-4 py-3 text-ink [&_:is(h1,h2,h3)]:text-pine!', wide === 'full' ? 'w-full sm:max-w-[46rem] sm:px-7 sm:py-6' : wide ? 'w-full sm:max-w-[34rem]' : 'sm:max-w-[30rem]')}>{children}</li>;
export const Me = ({ children, change }: { children: ReactNode; change?: string | (() => void) }) => {
  const c = 'inline-flex min-h-6 items-center text-sm font-medium underline underline-offset-4 hover:no-underline', label = <>Change<span className="sr-only"> this answer</span></>;
  return <li data-me className="say flex max-w-[85%] flex-wrap items-baseline gap-x-4 self-end rounded-[20px] rounded-br-[4px] bg-lime px-4 py-3 font-semibold text-pine"><span><span className="sr-only">You: </span>{children}</span>{typeof change === 'string' ? <Link href={change} className={c}>{label}</Link> : change && <button type="button" onClick={change} className={c}>{label}</button>}</li>;
};
/** The one heading on each page is the message that matters now. */
export const Big = ({ children, first }: { children: ReactNode; first?: boolean }) => <h1 className={cx(first ? 'text-[40px] leading-[0.98] sm:text-7xl' : 'text-[28px] leading-[1.08] sm:text-4xl')}>{children}</h1>;
export const chip = 'inline-flex min-h-11 items-center justify-center rounded-full border-2 border-lime px-4 font-semibold text-white hover:bg-lime hover:text-pine disabled:pointer-events-none disabled:opacity-45';
export const go = 'inline-flex min-h-12 items-center justify-center rounded-full bg-lime px-6 text-lg font-semibold text-pine hover:bg-white disabled:pointer-events-none disabled:opacity-45';

/** The conversation. `step` changes whenever there is something new to read. */
export function Chat({ step, children, reply }: { step: string; children: ReactNode; reply: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), foot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = box.current!, me = [...b.querySelectorAll<HTMLElement>('[data-me]')].at(-1);
    b.scrollTo({ top: me ? me.offsetTop - 16 : 0, behavior: 'instant' });
    if (talking) (foot.current!.querySelector<HTMLElement>('input:not([type=checkbox])') ?? foot.current!).focus({ preventScroll: true });
  }, [step]);
  return (
    <section aria-label="Chat with SIMrayu" className="flex h-[calc(100svh-var(--bars))] min-h-[520px] min-w-0 flex-col">
      <div className="flex items-center gap-3 border-b border-white/15 px-4 py-3 text-white sm:px-6"><span className="grid size-10 place-items-center rounded-full bg-white"><Mark size={24} /></span><p className="flex-1 leading-tight"><strong>SIMrayu</strong><span className="block text-sm text-mint">Automatic replies</span></p><Link href="/contact" className="min-h-10 content-center text-[15px] font-semibold underline underline-offset-4 hover:no-underline">Ask a person</Link></div>
      <div ref={box} tabIndex={0} role="log" aria-label="Messages" className="talk relative min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"><ol className="mx-auto flex min-h-full max-w-[860px] flex-col justify-end gap-2.5">{children}</ol></div>
      <div ref={foot} tabIndex={-1} role="group" aria-label="Your reply" onClickCapture={answered} onSubmitCapture={answered} className="border-t border-white/15 px-4 py-4 outline-none sm:px-6"><div className="mx-auto max-w-[860px]">{reply}</div></div>
    </section>
  );
}
