'use client';
import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button, Card, ConfirmButton, Input, Logo, Notice, PageHead, Textarea, cx, useToast } from '@simrayu/kit/portal';

const row = (n: number, cls: string) => Array.from({ length: n }, (_, i) => <span key={i} className={cls} />);
/** A small sketch of each part of the website's front page, in the website's order and with its headings. */
const parts: { n: string; on: boolean; lock?: string; dark?: boolean; mint?: boolean; art: ReactNode }[] = [
  { n: 'Trip sentence and plans', on: true, lock: 'Always on. This is where people buy', art: <span className="flex h-16 items-end gap-1.5">{['h-5', 'h-7 bg-forest!', 'h-9', 'h-11', 'h-14', 'h-16'].map((h) => <span key={h} className={cx('flex-1 rounded-t-[5px] bg-mint', h)} />)}</span> },
  { n: 'Departures from Kathmandu', on: true, dark: true, art: <span className="grid gap-2">{row(3, 'h-2 rounded-full bg-white/25')}</span> },
  { n: 'What takes you abroad?', on: true, art: <span className="grid grid-cols-2 gap-2">{row(4, 'h-6 rounded-[6px] bg-mist')}</span> },
  { n: 'More than one stop?', on: true, art: <span className="grid grid-cols-3 gap-2">{row(3, 'h-11 rounded-[8px] border-t-[18px] border-emerald bg-mist')}</span> },
  { n: 'Three steps, then you’re online', on: true, mint: true, art: <span className="grid grid-cols-3 items-end gap-2">{['h-7', 'h-10', 'h-13'].map((h) => <span key={h} className={cx('rounded-[8px] bg-white', h)} />)}</span> },
  { n: 'What you can count on', on: true, art: <span className="flex gap-3">{row(4, 'size-7 rounded-full bg-mint')}</span> },
  { n: 'Will it work on your phone?', on: true, art: <span className="grid grid-cols-2 gap-2">{row(1, 'h-9 rounded-[8px] border border-pine/30')}{row(1, 'h-9 rounded-[8px] bg-mint')}</span> },
  { n: 'Testimonials', on: false, lock: 'Stays off until there are real reviews', art: null },
  { n: 'Good questions', on: true, art: <span className="grid grid-cols-2 gap-2">{row(4, 'h-5 rounded-[6px] bg-mist')}</span> },
];
export default function Homepage() {
  const [list, setList] = useState(parts), [h, setH] = useState('Your signal, wherever you land.'), [s, setS] = useState('Tell us your trip and we’ll find the eSIM. Pay in rupees, and keep your Nepali number.'), toast = useToast();
  const move = (i: number, d: number) => { const l = [...list]; [l[i], l[i + d]] = [l[i + d], l[i]]; setList(l); };
  return (
    <><PageHead title="Homepage" actions={<ConfirmButton label="Publish" title="Publish the homepage?" confirm="Publish" disabled={!h.trim()} onConfirm={() => toast('Published in the demo. The website is unchanged')}>On the live system, every visitor sees it.</ConfirmButton>}>Change the opening words, and choose what appears and in which order.</PageHead>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="space-y-5">
          <Card className="space-y-4 p-5 sm:p-7"><h2 className="text-2xl">Opening</h2><Input label="Headline" value={h} maxLength={60} hint={`${h.length} of 60 characters`} onChange={(e) => setH(e.target.value)} /><Textarea label="Supporting text" rows={3} value={s} onChange={(e) => setS(e.target.value)} /></Card>
          <Card className="p-5 sm:p-7"><h2 className="text-2xl">Sections</h2><ol className="mt-3 divide-y divide-mint">{list.map((x, i) => <li key={x.n} className="flex items-center gap-1 py-2"><label className="flex min-h-11 flex-1 items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-forest" checked={x.on} disabled={!!x.lock} onChange={() => setList(list.map((y, j) => (j === i ? { ...y, on: !y.on } : y)))} /><span className="font-semibold">{x.n}{x.lock && <span className="block text-sm font-normal text-muted">{x.lock}</span>}</span></label>{([[-1, 'up', ArrowUp], [1, 'down', ArrowDown]] as const).map(([d, w, Icon]) => <button key={w} type="button" aria-label={`Move ${x.n} ${w}`} disabled={!list[i + d]} onClick={() => move(i, d)} className="grid size-10 shrink-0 place-items-center rounded-full text-forest hover:bg-mint disabled:opacity-35"><Icon size={19} aria-hidden /></button>)}</li>)}</ol></Card>
        </div>
        <section aria-labelledby="look" className="xl:sticky xl:top-26"><h2 id="look" className="mb-4 text-2xl">Preview</h2>
          <div className="overflow-hidden rounded-card bg-white p-3 shadow-soft"><div className="rounded-[14px] border border-mint bg-mist p-5 sm:p-6">
            <div className="flex items-center gap-4" aria-hidden><Logo width={120} /><span className="h-7 flex-1 rounded-full border border-pine/40 bg-white" /><span className="h-7 w-14 rounded-full bg-forest" /></div>
            <p className="mt-7 font-display text-4xl leading-[1.04] font-extrabold tracking-tight text-pine [overflow-wrap:anywhere]">{h}</p><p className="mt-3 max-w-md text-pine">{s}</p>
            <ol className="mt-6 space-y-3">{list.filter((x) => x.on).map((x) => <li key={x.n} className={cx('rounded-[14px] p-4', x.dark ? 'bg-ink text-white' : x.mint ? 'bg-mint text-pine' : 'bg-white text-pine shadow-soft')}><p className="mb-3 font-display text-lg font-bold">{x.n}</p><div aria-hidden>{x.art}</div></li>)}</ol>
          </div></div>
          <Notice className="mt-4">Prices on the homepage come from the catalogue, so they can’t be typed in here.</Notice></section>
      </div></>
  );
}
