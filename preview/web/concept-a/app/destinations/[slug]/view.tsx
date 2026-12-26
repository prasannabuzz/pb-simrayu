'use client';
import Link from 'next/link';
import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Button, Check, Empty, Waves, cx } from '@simrayu/ui';
import { destinationBySlug, destinations, filterPlans, noFilters, plansFor, type Filters } from '@simrayu/mock-data';
import { CompareBar, CoverageFlags, DestinationIcon, PlanCard, RegionCard } from '@/components/shop';

export function DestinationView({ slug }: { slug: string }) {
  const d = destinationBySlug(slug)!;
  const all = plansFor(slug);
  const [f, set] = useState<Filters>(noFilters);
  const [open, setOpen] = useState(false);
  const list = filterPlans(all, f);
  const up = (p: Partial<Filters>) => set({ ...f, ...p });
  const sel = 'min-h-11 w-full rounded-[10px] border border-forest/35 bg-white px-3 text-[15px]';
  const wider = destinations.filter((r) => r.covers && d.code && r.covers.includes(d.code)).slice(0, 2);
  const changed = JSON.stringify({ ...f, sort: 0 }) !== JSON.stringify({ ...noFilters, sort: 0 });
  return (
    <>
      <section className="on-dark bg-pine text-white"><div className="mx-auto max-w-6xl px-4 pt-8 pb-4 sm:px-6"><nav aria-label="Breadcrumb" className="text-sm text-mint"><Link href="/destinations" className="underline-offset-4 hover:underline">Destinations</Link> / {d.name}</nav><div className="mt-6 flex items-center gap-5"><DestinationIcon d={d} size={72} /><h1 className="text-4xl leading-none font-extrabold sm:text-6xl">{d.name}</h1></div><p className="mt-4 max-w-xl text-lg text-mint">{d.note}</p></div><Waves tone="dark" seed={d.base} className="h-16 sm:h-24" /></section>
      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <div className="lg:grid lg:grid-cols-[230px_1fr] lg:gap-8">
          <div>
            <Button variant="secondary" className="mb-4 w-full lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)}><SlidersHorizontal size={18} aria-hidden />{open ? 'Hide filters' : 'Filter plans'}</Button>
            <form aria-label="Filter plans" onSubmit={(e) => e.preventDefault()} className={cx('mb-6 space-y-4 lg:sticky lg:top-24 lg:block', !open && 'hidden')}>
              <label className="block"><span className="mb-1.5 block text-sm font-semibold text-pine">Data</span><select className={sel} value={f.data} onChange={(e) => up({ data: e.target.value as Filters['data'] })}><option value="any">Any amount</option><option value="small">Up to 3 GB</option><option value="medium">4 to 10 GB</option><option value="large">More than 10 GB</option><option value="unlimited">Unlimited</option></select></label>
              <label className="block"><span className="mb-1.5 block text-sm font-semibold text-pine">Lasts at least</span><select className={sel} value={f.days} onChange={(e) => up({ days: e.target.value as Filters['days'] })}><option value="any">Any length</option><option value="7">7 days</option><option value="15">15 days</option><option value="30">30 days</option></select></label>
              <label className="block"><span className="mb-1.5 block text-sm font-semibold text-pine">Price up to</span><select className={sel} value={f.maxUsd ?? ''} onChange={(e) => up({ maxUsd: e.target.value ? Number(e.target.value) : null })}><option value="">Any price</option><option value="5">USD 5</option><option value="10">USD 10</option><option value="20">USD 20</option></select></label>
              <div><Check label="Calls and texts" checked={f.calls} onChange={(e) => up({ calls: e.target.checked })} /><Check label="Can be topped up" checked={f.topUp} onChange={(e) => up({ topUp: e.target.checked })} /><Check label="5G where available" checked={f.fiveG} onChange={(e) => up({ fiveG: e.target.checked })} /></div>
              {changed && <Button variant="quiet" size="sm" onClick={() => set({ ...noFilters, sort: f.sort })}>Clear filters</Button>}
            </form>
          </div>
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl" aria-live="polite">{list.length} {list.length === 1 ? 'plan' : 'plans'}</h2><label className="flex items-center gap-2 text-sm text-muted">Sort<select className="min-h-10 rounded-[10px] border border-forest/35 bg-white px-2 text-[15px] text-ink" value={f.sort} onChange={(e) => up({ sort: e.target.value as Filters['sort'] })}><option value="recommended">Recommended</option><option value="price">Lowest price</option><option value="data">Most data</option><option value="days">Longest</option></select></label></div>
            {list.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.map((p) => <PlanCard key={p.id} plan={p} />)}</div> : <Empty title="No plan fits all of that" action={<Button onClick={() => set(noFilters)}>Clear filters</Button>}>Loosen one filter and try again.</Empty>}
          </div>
        </div>
        <CompareBar />
        <section className="mt-14"><h2 className="text-2xl">Where these plans work</h2><div className="mt-4"><CoverageFlags d={d} /></div></section>
        {wider.length > 0 && <section className="mt-14"><h2 className="text-2xl">Visiting more than {d.name}?</h2><div className="mt-4 grid gap-4 md:grid-cols-2">{wider.map((r) => <RegionCard key={r.slug} d={r} />)}</div></section>}
      </div>
    </>
  );
}
