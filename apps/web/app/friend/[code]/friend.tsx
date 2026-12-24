'use client';
import { useCallback, useEffect, useState } from 'react';
import { Gift, TicketX } from 'lucide-react';
import { Page } from '@/components/chrome';
import { ResultIcon } from '@/components/field';
import { Button, ButtonLink, Card, Notice } from '@/components/kit';
import { api, messageOf } from '@/lib/api';
import { keepFriendCode } from '@/lib/store';

const h1 = 'text-4xl leading-tight';
/** Where a shared link lands. The code is remembered in this browser, so checkout can add it. */
export function Friend({ code }: { code: string }) {
  const [a, setA] = useState<{ works: boolean; percent: number | null } | null>(null), [err, setErr] = useState('');
  const look = useCallback(() => { setErr(''); api<{ works: boolean; percent: number | null }>(`/referrals/${encodeURIComponent(code)}`).then((x) => { if (x.works) keepFriendCode(code.toUpperCase()); setA(x); }, (e) => setErr(messageOf(e))); }, [code]);
  useEffect(look, [look]);
  if (!a) return <Page narrow>{err ? <Notice tone="bad" title={err}><Button size="sm" variant="secondary" className="mt-2" onClick={look}>Try again</Button></Notice> : <p role="status" className="text-muted">Checking your code</p>}</Page>;
  return <Page narrow className="max-w-[560px]!"><Card>
    {a.works ? <><ResultIcon><Gift size={28} /></ResultIcon><h1 className={h1}>A friend gives you {a.percent}% off</h1><p className="mt-2 text-lg text-muted">It’s for your first eSIM from SIMrayu. Choose a plan, and we’ll add the code at checkout.</p><ButtonLink href="/destinations" size="lg" className="mt-6 w-full">Find a plan</ButtonLink><p className="mt-4 text-[15px] text-muted">On another phone or computer, enter <strong className="font-semibold tracking-wider text-ink">{code.toUpperCase()}</strong> yourself. The discount can be smaller on plans that are already near their lowest price.</p></>
      : <><ResultIcon warn><TicketX size={28} /></ResultIcon><h1 className={h1}>This code doesn’t work</h1><p className="mt-2 text-lg text-muted">It may have a typing mistake, or it was switched off. Ask your friend for a new link.</p><ButtonLink href="/destinations" size="lg" className="mt-6 w-full">See all destinations</ButtonLink></>}
  </Card></Page>;
}
