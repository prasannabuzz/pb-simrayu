'use client';
import { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { faqs } from '@simrayu/storefront/content';
import { Button, Card, ConfirmButton, Input, PageHead, Textarea, useToast } from '@simrayu/kit/portal';
export default function Faqs() {
  const [list, setList] = useState(() => faqs.map((f, i) => ({ id: i + 1, ...f }))); const toast = useToast();
  const up = (id: number, p: object) => setList(list.map((x) => (x.id === id ? { ...x, ...p } : x))); const move = (i: number, d: number) => { const l = [...list]; [l[i], l[i + d]] = [l[i + d], l[i]]; setList(l); };
  return <><PageHead title="Questions" actions={<><Button variant="secondary" onClick={() => setList([...list, { id: Math.max(0, ...list.map((x) => x.id)) + 1, q: '', a: '' }])}>Add a question</Button><Button disabled={list.some((x) => !x.q.trim() || !x.a.trim())} onClick={() => toast('Saved for this demo')}>Save</Button></>}>Shown on the homepage and in the help centre, in this order.</PageHead><ol className="space-y-4">{list.map((x, i) => <li key={x.id}><Card className="p-5 sm:p-7"><div className="grid gap-4 lg:grid-cols-2"><Input label={`Question ${i + 1}`} value={x.q} onChange={(e) => up(x.id, { q: e.target.value })} /><Textarea label="Answer" rows={4} value={x.a} onChange={(e) => up(x.id, { a: e.target.value })} /></div><div className="mt-3 flex gap-1"><Button size="sm" variant="quiet" disabled={i === 0} aria-label={`Move question ${i + 1} up`} onClick={() => move(i, -1)}><ArrowUp size={16} />Up</Button><Button size="sm" variant="quiet" disabled={i === list.length - 1} aria-label={`Move question ${i + 1} down`} onClick={() => move(i, 1)}><ArrowDown size={16} />Down</Button><ConfirmButton size="sm" variant="danger" label="Remove" title="Remove this question?" confirm="Remove" onConfirm={() => setList(list.filter((y) => y.id !== x.id))}>{x.q}</ConfirmButton></div></Card></li>)}</ol></>;
}
