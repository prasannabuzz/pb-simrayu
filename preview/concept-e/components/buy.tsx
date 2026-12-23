'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { destinationBySlug, destinations, lengths, planById, planTitle, plansFor, suggest, uses, type Plan, type UseId } from '@simrayu/mock-data';
import { CoverageFlags, PlaceSearch, planFacts } from './bits';
import { Big, Chat, Me, Us, chip, go } from './chat';
import { Flag, Rows, textLink } from './kit';
import { PlaceList, Shell } from './shell';
import { useStore } from '@/lib/store';

const popular = destinations.filter((d) => d.kind === 'country' && d.popular).sort((a, b) => a.popular! - b.popular!).slice(0, 6);
const label = (p: Plan) => `${planTitle(p)}${p.voiceMin ? ' with calls' : ''}, ${p.days} days`;

/** The address holds the answers so far, so Back undoes one answer and any step can be shared. */
export function Buy({ slug, planId }: { slug?: string; planId?: string }) {
  const d = slug ? destinationBySlug(slug) : undefined, p = planId ? planById(planId) : undefined;
  const { money, currency } = useStore(), router = useRouter();
  const [help, setHelp] = useState<{ days?: number; use?: UseId } | null>(null);
  const tip = d && help?.days && help.use ? suggest(d.slug, help.days, help.use) : null;
  const step = p ? p.id : tip ? 'tip' : help ? `help${help.days ?? ''}` : d ? d.slug : 'start';
  const pick = (x: Plan) => router.push(`/plans/${x.id}`);
  const reply = !d ? <PlaceSearch up className="rounded-full border-white!" onPick={(x) => router.push(`/destinations/${x.slug}`)} />
    : p ? <div className="flex flex-wrap gap-2"><Link href={`/checkout/${p.id}`} className={go}>Buy this eSIM</Link><Link href={`/destinations/${d.slug}`} className={chip}>Pick another size</Link></div>
    : tip ? <div className="flex flex-wrap gap-2"><button type="button" className={go} onClick={() => pick(tip.plan)}>Take {label(tip.plan)}</button><button type="button" className={chip} onClick={() => setHelp(null)}>Show all sizes</button></div>
    : help ? <div className="flex flex-wrap gap-2">{!help.days ? lengths.map((l) => <button key={l.days} type="button" className={chip} onClick={() => setHelp({ days: l.days })}>{l.label[0].toUpperCase() + l.label.slice(1)}</button>) : uses.map((u) => <button key={u.id} type="button" className={chip} onClick={() => setHelp({ ...help, use: u.id })}>{u.label[0].toUpperCase() + u.label.slice(1)}</button>)}</div>
    : <button type="button" className={go} onClick={() => setHelp({})}>Help me choose</button>;
  return (
    <Shell side={<PlaceList active={d?.slug} />}>
      <Chat step={step} reply={reply}>
        {!d && <><Us><p>Namaste! I can get you online abroad. You pay in rupees and the eSIM arrives here in the chat.</p></Us><Us wide="full"><Big first>Where are you going?</Big><ul className="mt-4 flex flex-wrap gap-2">{popular.map((x) => <li key={x.slug}><Link href={`/destinations/${x.slug}`} className="inline-flex min-h-11 items-center gap-2.5 rounded-full bg-mint px-4 font-semibold text-pine hover:bg-lime"><Flag code={x.code!} size={22} />{x.name}</Link></li>)}</ul></Us></>}
        {d && <Me change="/">{d.name}</Me>}
        {d && !p && <Us wide>{help ? <p className="text-lg font-semibold text-pine">How much data do you want?</p> : <><Big>How much data do you want?</Big>{d.covers && <details className="mt-2"><summary className="min-h-9 content-center font-semibold text-forest">Works in {d.covers.length} countries</summary><div className="py-2"><CoverageFlags d={d} /></div></details>}
          <ul className="mt-3 divide-y divide-mint">{plansFor(d.slug).map((x) => <li key={x.id}><Link href={`/plans/${x.id}`} className="group -mx-2 flex min-h-13 items-center gap-3 rounded-[10px] px-2 hover:bg-mint"><strong className="font-display text-xl text-pine">{planTitle(x)}</strong><span className="flex-1 text-[15px] text-muted group-hover:text-pine">{x.voiceMin && 'with calls, '}{x.days} days</span><span className="tnum font-semibold text-pine">{money(x.price)}</span></Link></li>)}</ul></>}</Us>}
        {help && !p && <><Me change={() => setHelp(null)}>Help me choose</Me>{help.days ? <Us><p className="text-lg font-semibold text-pine">How long will you be away?</p></Us> : <Us><Big>How long will you be away?</Big></Us>}</>}
        {help?.days && !p && <><Me change={() => setHelp({})}>{lengths.find((l) => l.days === help.days)!.label.replace(/^./, (c) => c.toUpperCase())}</Me>{help.use ? <Us><p className="text-lg font-semibold text-pine">What will you do most?</p></Us> : <Us><Big>What will you do most?</Big></Us>}</>}
        {tip && help?.use && !p && <><Me change={() => setHelp({ days: help.days })}>{uses.find((u) => u.id === help.use)!.label.replace(/^./, (c) => c.toUpperCase())}</Me><Us><Big>{label(tip.plan)} should do it</Big><p className="tnum mt-2 text-lg font-semibold text-pine">{money(tip.plan.price)}</p><p className="mt-1">{tip.short === 'days' ? `Our longest plans last ${tip.plan.days} days, so you’d need another one after that.` : tip.short === 'data' ? 'It is our biggest plan for that long. Heavy use may still run out.' : `By our estimate you’ll use about ${tip.needGb} GB.`}</p></Us></>}
        {p && d && <><Us><p>How much data do you want?</p></Us><Me change={`/destinations/${d.slug}`}>{label(p)}</Me><Us wide><Big>{p.name}</Big><p className="tnum mt-1 font-display text-3xl font-extrabold text-forest">{money(p.price)}</p><p className="mt-1 text-sm text-muted">For {p.days} days. Final price, tax and fees included.{currency === 'USD' && ' Khalti, eSewa and bank transfer charge in NPR.'}</p><Rows className="mt-2" items={planFacts(p)} /></Us><Us><p>You get your money back if we can’t deliver. After delivery, ask within 30 days and before using any data. <Link href="/policies/refunds" className={textLink}>Refund policy</Link></p></Us></>}
      </Chat>
    </Shell>
  );
}
