'use client';
import { useState } from 'react';
import { Logo, cx } from '@simrayu/ui';

const concepts = [
  { id: 'a', name: 'The shop', idea: 'Customers browse places and plan cards, filter them, and compare up to three.', good: 'Familiar. People who know what they want can scan many plans quickly.', cost: 'First-time buyers have to work out how much data they need.' },
  { id: 'b', name: 'The guide', idea: 'Customers finish one sentence about their trip and get one suggested plan.', good: 'Helps first-time buyers decide, and asks for one thing at a time on a phone.', cost: 'Less usual. The suggestion depends on usage estimates we still need to check.' },
  { id: 'c', name: 'The map', idea: 'Customers put their stops on a map and see one eSIM for the whole trip, or one for each place.', good: 'The only one that plans a trip with several stops. The map makes it easy to remember.', cost: 'The map takes up room on a phone. Someone going to one place gains less from it.' },
  { id: 'd', name: 'The window seat', idea: 'Every place is a view through a plane window. More data raises the blind.', good: 'Photos make people want to go, and the blind shows how sizes compare at a glance.', cost: 'Every new country needs a good photo. The pages are heavier on slow data.' },
  { id: 'e', name: 'The chat', idea: 'Customers buy by answering a few messages. The QR code arrives in the same conversation.', good: 'Feels like the messaging apps people already use. One question at a time, and every answer can be changed.', cost: 'Slower for someone who already knows the plan they want. Replies are set answers, not a person.' },
  { id: 'f', name: 'The calendar', idea: 'Customers mark the days they’re away. Each plan fills in the days it covers.', good: 'Shows before paying if a plan would run out mid-trip. Every place is priced for the whole trip.', cost: 'Asks for dates first, so it suits people whose trip is booked. It checks days, not how much data they need.' },
  { id: 'g', name: 'The marketplace', idea: 'A search box on every page, then a list of packages grouped by how long they last. Laid out like airalo.com.', good: 'Anyone who has bought an eSIM elsewhere will know how to use it. The search follows them down the page.', cost: 'Looks like a well-known seller, so it needs its own character before launch. Someone comparing the two may see little difference.' },
  { id: 'h', name: 'The mountain view', idea: 'A Himalayan dawn, a hand of photo cards, then plans as wide rows with their own pages. Laid out like Visa Compass.', good: 'The most scenic opening, and clearly from Nepal. The tab bar makes it feel like an app on a phone.', cost: 'Close to a competitor in Nepal, so it needs its own character before launch. Every new country needs a good photo.' },
  { id: 'i', name: 'The best of three', idea: 'Concept B’s sentence and bars, on Concept A’s green waves, with Concept G’s search box, white cards and drawings.', good: 'Helps first-time buyers decide, and still lets people who know what they want search or browse.', cost: 'The home page is long, about the same as Concept A’s. The suggestion depends on usage estimates we still need to check.' },
  { id: 'j', name: 'The light one', idea: 'Concept I without the dark green waves: Concept G’s pale page and loose shapes, and Concept A’s phone check.', good: 'Everything Concept I does, on a lighter page. The phone check can be searched and asks where the phone was bought.', cost: 'The opening is quieter than the dark one. The home page is long, and the suggestion depends on usage estimates we still need to check.' },
  { id: 'k', name: 'The rhododendron', idea: 'Concept J in the colours and logo of brand guidelines v3: Cream pages, Charcoal panels and Rhododendron buttons.', good: 'Warmer and bolder than the green, and the Buy buttons stand out more. Green is left for the logo and for “connected” or “done”.', cost: 'The brand red is close to the red used for errors, so mistakes rely more on their icon and words.' },
  { id: 'l', name: 'The indigo dusk', idea: 'Concept J in the colours and logo of brand guidelines v4: Cloud pages, Ink panels, Indigo buttons and an Apricot accent.', good: 'Calm, and the Apricot Buy button is hard to miss. Error red stays clearly different from the brand colours.', cost: 'Indigo and lilac are common in technology brands, so it may feel less like Nepal than the other two themes.' },
] as const;
const screens = [
  { id: 'home', path: '', name: 'Home', a: 'Search box and a departures list.', b: 'A sentence to complete. The bars are the plan sizes.', c: 'A map from Kathmandu. Tap a place to add a stop.', d: 'A row of plane windows, one for each popular place.', e: 'A chat that opens with “Where are you going?”', f: 'A calendar. Mark your days, then pick a place.', g: 'A search box, an offer and a green panel of places.', h: 'Mountains, a search box and photo cards that turn.', i: 'The sentence and bars in a card over the waves, then the departures list.', j: 'The sentence and bars in a white card on a pale page with loose shapes. Its own dropdowns, with flags and prices.', k: 'The same page as Concept J, in Rhododendron, Charcoal and Cream. The drawings are recoloured too.', l: 'The same page as Concept J, in Indigo, Ink and Cloud, with an Apricot Buy button. The drawings are at dusk.' },
  { id: 'places', path: '/destinations', name: 'Places', a: 'Cards, split into countries, regions and global.', b: 'One A to Z list, with multi-country plans beside it.', c: 'The map and a list, grouped by part of the world.', d: 'A wall of windows, sorted by kind of trip.', e: 'A list of places beside the chat.', f: 'One ruled sheet, with prices for your dates.', g: 'Four tabs: popular, local, regional and global.', h: 'Photo rows with filter pills and sorting.', i: 'Three tabs and a box to filter by name.', j: 'The same tabs and filter as Concept I, on the pale page.', k: 'The same tabs and filter as Concept J, in the new colours.', l: 'The same tabs and filter as Concept J, in the new colours.' },
  { id: 'plans', path: '/destinations/thailand', name: 'Choosing a plan', a: 'Filters and plan cards, then a separate page for each plan.', b: 'Pick a bar. Its details appear on the same page.', c: 'A price list. Open a line to see details and buy.', d: 'One big window. A bigger size opens the blind further.', e: 'Pick a size from a message, or ask for help choosing.', f: 'Days with data are filled in. Days without are crossed out.', g: 'Packages grouped by days. The price stays at the bottom.', h: 'Wide rows with filters, then a page for each plan.', i: 'A drawing of the place, the bars, and the plan’s details below.', j: 'The same as Concept I, on the pale page.', k: 'The same as Concept J. The chosen size is Rhododendron.', l: 'The same as Concept J. The chosen size is Indigo.' },
  { id: 'checkout', path: '/checkout/thailand-5gb-30d', name: 'Checkout', a: 'Everything on one page.', b: 'Three short steps, one open at a time.', c: 'One short form. The payment buttons are the last step.', d: 'One short form beside a window that is almost shut.', e: 'One question at a time, answered in the chat.', f: 'One form beside the days you’re paying for.', g: 'Two white cards beside an order summary.', h: 'One card beside a photo and the total.', i: 'Three short steps in cards, beside the order and total.', j: 'The same three steps as Concept I.', k: 'The same three steps as Concept J, beside a Charcoal order summary.', l: 'The same three steps as Concept J, beside an Ink order summary.' },
  { id: 'order', path: '/orders/SR-DEMO', name: 'eSIM ready', a: 'Code, plan and steps in separate cards.', b: 'One line from payment to landing.', c: 'The code comes first. The line on the map fills as the order moves.', d: 'The blind lifts as the order moves, and the code appears.', e: 'The code and install steps arrive as messages.', f: 'The code, with the day to install it marked.', g: 'One column of cards under an illustration.', h: 'The code and data left, side by side.', i: 'One line from payment to landing, with data left as bars.', j: 'The same line and bars as Concept I.', k: 'The same as Concept J. Finished steps and data left stay green.', l: 'The same as Concept J. Finished steps and data left stay green.' },
  { id: 'account', path: '/account', name: 'My eSIMs', a: 'A card for each eSIM.', b: 'A row for each eSIM, with data left as bars.', c: 'Your eSIMs on the map, with a line for data left.', d: 'A window for each eSIM. The blind comes down as data is used.', e: 'A row for each eSIM, which opens its chat.', f: 'Each eSIM on its own calendar.', g: 'An illustrated card for each eSIM.', h: 'A photo card for each eSIM.', i: 'An illustrated card for each eSIM, with data left as bars.', j: 'The same cards as Concept I.', k: 'The same cards as Concept J, with recoloured drawings.', l: 'The same cards as Concept J, with recoloured drawings.' },
] as const;
const portals = [
  { id: 'ops', name: 'Operations', idea: 'Orders, bank transfers, refunds, prices and support, with a dark menu down the side.' },
  { id: 'cms', name: 'CMS', idea: 'Pages, posts, questions and policies, in the same frame as Operations.' },
] as const;
const sizes = { desktop: [1440, 1000], phone: [375, 812] } as const;

export default function Designs() {
  const [size, setSize] = useState<keyof typeof sizes>('desktop');
  const [w, h] = sizes[size];
  const shot = (c: (typeof concepts)[number]['id'], s: (typeof screens)[number], eager?: boolean) => <img src={`/shots/${c}-${s.id}-${size}.webp`} width={w} height={h} loading={eager ? 'eager' : 'lazy'} alt={`${s.name} in Concept ${c.toUpperCase()}, ${size}`} className="block h-auto w-full rounded-card border border-mint transition-colors group-hover:border-forest" />;
  return (
    <main className="mx-auto max-w-[1400px] px-4 pt-8 pb-24 sm:px-8">
      <Logo width={150} />
      <div className="mt-12 flex flex-wrap items-end justify-between gap-6">
        <div><h1 className="text-4xl leading-tight font-extrabold sm:text-6xl">Website designs</h1><p className="mt-3 max-w-2xl text-lg text-muted">Concept J was chosen, and the website is now being built from it. The other designs stay here to look back on, and Concepts K and L try new colours on it. They all use the same sample plans, prices and orders.</p></div>
        <div role="group" aria-label="Preview size" className="flex rounded-card border border-forest p-1">{(['desktop', 'phone'] as const).map((s) => <button key={s} type="button" aria-pressed={size === s} onClick={() => setSize(s)} className={cx('min-h-11 rounded-[6px] px-5 font-semibold', size === s ? 'bg-pine text-white' : 'text-forest hover:bg-mist')}>{s === 'desktop' ? 'Desktop' : 'Phone'}</button>)}</div>
      </div>

      <div className="mt-10 grid gap-x-10 gap-y-16 md:grid-cols-2 xl:grid-cols-3">
        {concepts.map((c) => (
          <section key={c.id} aria-labelledby={`c-${c.id}`} className="flex flex-col">
            <a href={`/concept-${c.id}`} className={cx('group block', size === 'phone' && 'w-full max-w-[300px]')} tabIndex={-1} aria-hidden>{shot(c.id, screens[0], true)}</a>
            <h2 id={`c-${c.id}`} className="mt-6 text-3xl">Concept {c.id.toUpperCase()}: {c.name}{c.id === 'j' && <span className="ml-3 inline-block rounded-full bg-lime px-3 py-1 align-middle font-sans text-sm font-semibold text-pine">Chosen</span>}</h2>
            <p className="mt-2 max-w-xl text-lg">{c.idea}</p>
            <dl className="mt-4 mb-6 max-w-xl space-y-2 text-muted"><div><dt className="inline font-semibold text-pine">Strength: </dt><dd className="inline">{c.good}</dd></div><div><dt className="inline font-semibold text-pine">Trade-off: </dt><dd className="inline">{c.cost}</dd></div></dl>
            <a href={`/concept-${c.id}`} className="mt-auto inline-flex min-h-13 w-fit items-center rounded-card bg-forest px-7 text-lg font-semibold text-white hover:bg-pine">Open Concept {c.id.toUpperCase()}</a>
          </section>
        ))}
      </div>

      <h2 className="mt-24 text-3xl sm:text-4xl">Screen by screen</h2>
      <p className="mt-2 text-lg text-muted">Select a picture to open that page. Inside a design, the bar at the top switches to the same page in the others.</p>
      <div className="mt-6">{screens.slice(1).map((s) => (
        <section key={s.id} aria-labelledby={`s-${s.id}`} className="border-t-2 border-pine py-8">
          <h3 id={`s-${s.id}`} className="text-2xl">{s.name}</h3>
          <div className="mt-4 flex gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-3 lg:gap-x-6 lg:gap-y-10">{concepts.map(({ id: c }) => <a key={c} href={`/concept-${c}${s.path}`} className={cx('group flex w-[72vw] max-w-[320px] shrink-0 flex-col justify-between lg:w-full lg:max-w-none', size === 'phone' && 'sm:max-w-[300px]')}><span className="mb-3 block"><strong className="text-pine">Concept {c.toUpperCase()}.</strong> {s[c]}</span>{shot(c, s)}</a>)}</div>
        </section>
      ))}</div>

      <section aria-labelledby="portals" className="border-t-2 border-pine pt-12"><h2 id="portals" className="text-3xl sm:text-4xl">Earlier Operations and CMS</h2>
        <p className="mt-2 max-w-2xl text-lg text-muted">How the two staff portals looked before they were redesigned to match the chosen website.</p>
        <div className="mt-8 grid gap-x-10 gap-y-14 md:grid-cols-2">{portals.map((p) => <section key={p.id} aria-labelledby={`p-${p.id}`} className="flex flex-col"><a href={`/${p.id}`} tabIndex={-1} aria-hidden className={cx('group block', size === 'phone' && 'w-full max-w-[300px]')}><img src={`/shots/${p.id}-home-${size}.webp`} width={w} height={h} loading="lazy" alt="" className="block h-auto w-full rounded-card border border-mint transition-colors group-hover:border-forest" /></a><h3 id={`p-${p.id}`} className="mt-6 text-3xl">{p.name}</h3><p className="mt-2 mb-6 max-w-xl text-lg">{p.idea}</p><a href={`/${p.id}`} className="mt-auto inline-flex min-h-13 w-fit items-center rounded-card bg-forest px-7 text-lg font-semibold text-white hover:bg-pine">Open earlier {p.name}</a></section>)}</div></section>
    </main>
  );
}
