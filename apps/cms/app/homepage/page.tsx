'use client';
import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Card, Empty, Input, Load, Logo, Notice, PageHead, Textarea, cx, useApi, useStaff } from '@simrayu/kit/portal';
import { HOME_PARTS, homeParts, type HomePart } from '@simrayu/kit/text';
import { PastVersions, SearchWords, Situation, State, Where, WithEntry, Workflow, useDraft } from '@/components/draft';
import type { Entry, Row } from '@/lib/types';

const row = (n: number, cls: string) => Array.from({ length: n }, (_, i) => <span key={i} className={cls} />);
/** A small sketch of each part of the website's front page. */
const looks: Record<HomePart, { dark?: boolean; mint?: boolean; art: ReactNode }> = {
  places: { dark: true, art: <span className="grid gap-2">{row(3, 'h-2 rounded-full bg-white/25')}</span> },
  stops: { art: <span className="grid grid-cols-3 gap-2">{row(3, 'h-11 rounded-[8px] border-t-[18px] border-emerald bg-mist')}</span> },
  steps: { mint: true, art: <span className="grid grid-cols-3 items-end gap-2">{['h-7', 'h-10', 'h-13'].map((h) => <span key={h} className={cx('rounded-[8px] bg-white', h)} />)}</span> },
  promises: { art: <span className="flex gap-3">{row(4, 'size-7 rounded-full bg-mint')}</span> },
  phone: { art: <span className="grid grid-cols-2 gap-2">{row(1, 'h-9 rounded-[8px] border border-pine/30')}{row(1, 'h-9 rounded-[8px] bg-mint')}</span> },
  reviews: { art: <span className="grid grid-cols-3 gap-2">{row(3, 'h-11 rounded-[8px] border-l-4 border-emerald bg-mist')}</span> },
  questions: { art: <span className="grid grid-cols-2 gap-2">{row(4, 'h-5 rounded-[6px] bg-mist')}</span> },
};
const trip = <span className="flex h-16 items-end gap-1.5">{['h-5', 'h-7 bg-forest!', 'h-9', 'h-11', 'h-14', 'h-16'].map((h) => <span key={h} className={cx('flex-1 rounded-t-[5px] bg-mint', h)} />)}</span>;
const all = Object.keys(HOME_PARTS) as HomePart[], TRIP = 'Trip sentence and plans';

function Form({ entry }: { entry: Entry }) {
  const d = useDraft(entry), { f, up } = d, edit = useStaff().can('content.edit'), shown = homeParts(f.body), [err, setErr] = useState('');
  // Hidden parts wait at the end of the list.
  const list = [...shown, ...all.filter((p) => !shown.includes(p))], put = (parts: HomePart[]) => up({ body: parts.join('\n') });
  const move = (i: number, by: number) => { const l = [...shown]; [l[i], l[i + by]] = [l[i + by], l[i]]; put(l); };
  const check = () => { setErr(f.title.trim() ? '' : 'Add a headline'); return !!f.title.trim(); };
  return (
    <><PageHead title="Homepage" actions={<State d={d} />}><Where d={d} /></PageHead><Situation d={d} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-2">
        <div className="space-y-5"><fieldset disabled={!edit} className="min-w-0 space-y-5">
          <Card className="space-y-4 p-5 sm:p-7"><h2 className="text-2xl">Opening</h2><Input label="Headline" value={f.title} error={err} maxLength={60} hint={`${f.title.length} of 60 characters`} onChange={(e) => up({ title: e.target.value })} /><Textarea label="Supporting text" rows={3} maxLength={500} value={f.summary} onChange={(e) => up({ summary: e.target.value })} /></Card>
          <Card className="p-5 sm:p-7"><h2 className="text-2xl">Sections</h2><p className="mt-1 text-muted">{TRIP} always come first. This is where people buy.</p><ol className="mt-3 divide-y divide-mint">{list.map((p, i) => { const on = shown.includes(p), name = HOME_PARTS[p]; return <li key={p} className="flex items-center gap-1 py-2"><label className="flex min-h-11 flex-1 items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-forest" checked={on} onChange={() => put(on ? shown.filter((x) => x !== p) : [...shown, p])} /><span className={cx('font-semibold', !on && 'text-muted')}>{name}</span></label>{([[-1, 'up', ArrowUp], [1, 'down', ArrowDown]] as const).map(([by, w, Icon]) => <button key={w} type="button" aria-label={`Move ${name} ${w}`} disabled={!on || !shown[i + by]} onClick={() => move(i, by)} className="grid size-10 shrink-0 place-items-center rounded-full text-forest hover:bg-mint disabled:opacity-35"><Icon size={19} aria-hidden /></button>)}</li>; })}</ol></Card>
          <SearchWords d={d} fallback="The website’s name" /></fieldset>
          <Workflow d={d} check={check} /><PastVersions d={d} />
        </div>
        <section aria-labelledby="look" className="xl:sticky xl:top-26"><h2 id="look" className="mb-4 text-2xl">Preview</h2>
          <div className="overflow-hidden rounded-card bg-white p-3 shadow-soft"><div className="rounded-[14px] border border-mint bg-mist p-5 sm:p-6">
            <div className="flex items-center gap-4" aria-hidden><Logo width={120} /><span className="h-7 flex-1 rounded-full border border-pine/40 bg-white" /><span className="h-7 w-14 rounded-full bg-forest" /></div>
            <p className="mt-7 font-display text-4xl leading-[1.04] font-extrabold tracking-tight text-pine [overflow-wrap:anywhere]">{f.title}</p><p className="mt-3 max-w-md text-pine">{f.summary}</p>
            <ol className="mt-6 space-y-3">{[{ name: TRIP, dark: false, mint: false, art: trip }, ...shown.map((p) => ({ name: HOME_PARTS[p], ...looks[p] }))].map((x) => <li key={x.name} className={cx('rounded-[14px] p-4', x.dark ? 'bg-ink text-white' : x.mint ? 'bg-mint text-pine' : 'bg-white text-pine shadow-soft')}><p className="mb-3 font-display text-lg font-bold">{x.name}</p><div aria-hidden>{x.art}</div></li>)}</ol>
          </div></div>
          <Notice className="mt-4">Prices on the homepage come from the catalogue, so they can’t be typed in here.{shown.includes('reviews') && ` “${HOME_PARTS.reviews}” stays hidden until three testimonials are published.`}</Notice></section>
      </div></>
  );
}
export default function Homepage() {
  return <Load from={useApi<Row[]>('/cms/entries?type=banner')}>{(rows) => { const home = rows.find((r) => r.slug === 'home'); return home ? <WithEntry id={home.id}>{(e) => <Form entry={e} />}</WithEntry> : <Empty page title="The homepage text isn’t set up yet">The website shows its built-in words. Run the API’s setup to add this.</Empty>; }}</Load>;
}
