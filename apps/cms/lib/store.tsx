'use client';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export type Status = 'Draft' | 'In review' | 'Scheduled' | 'Published' | 'Unpublished';
export const statusTone = { Draft: 'neutral', 'In review': 'info', Scheduled: 'warn', Published: 'good', Unpublished: 'neutral' } as const;
export interface Entry { id: string; type: 'Blog' | 'Page' | 'Policy' | 'Guide' | 'Banner'; title: string; slug: string; summary: string; body: string; seoTitle: string; seoText: string; status: Status; updated: string; when?: string }
export interface Revision { id: number; entry: string; title: string; who: string; at: string; note: string; snapshot: Pick<Entry, 'title' | 'summary' | 'body'> }
const e = (id: string, type: Entry['type'], title: string, status: Status, summary: string, body: string, updated: string, when?: string): Entry => ({ id, type, title, slug: id, summary, body, seoTitle: `${title} | SIMrayu`, seoText: summary, status, updated, when });
const seed: Entry[] = [
  e('install-before-you-fly', 'Blog', 'Install your eSIM before you fly', 'Published', 'Ten quiet minutes on home Wi-Fi beat ten rushed ones at arrivals.', 'Your phone needs an internet connection to add an eSIM. Home Wi-Fi is the easiest place to do it.\n\nOpen the order page and scan the code.', '2026-12-18'),
  e('how-much-data', 'Blog', 'How much data does a week away need?', 'Published', 'Maps and messages use very little. Video uses nearly all of it.', 'Messages, maps and email are light.\n\nVideo is what empties a plan.', '2026-12-15'),
  e('winter-in-japan', 'Blog', 'Winter in Japan, online from the airport', 'Scheduled', 'What to set up before you land in Tokyo.', 'A sample scheduled post.', '2026-12-20', '2026-12-28T09:00'),
  e('losar-banner', 'Banner', 'Losar travel offer', 'In review', 'Homepage banner for the Losar discount.', 'Going home for Losar? Your eSIM can wait in your phone.', '2026-12-21'),
  e('about', 'Page', 'About SIMrayu', 'Published', 'Who we are and where the name comes from.', 'SIMrayu is a travel eSIM shop from Nepal.', '2026-12-10'),
  e('install-guide', 'Guide', 'Install guide', 'Published', 'Steps for iPhone and Android.', 'Do this on Wi-Fi, ideally before you travel.', '2026-12-12'),
  e('refunds', 'Policy', 'Refund policy', 'Draft', 'When you get your money back.', 'Draft layout. A lawyer must approve this before launch.', '2026-12-19'),
  e('privacy', 'Policy', 'Privacy policy', 'Draft', 'What we collect, why, and who sees it.', 'Draft layout. A lawyer must approve this before launch.', '2026-12-19'),
];
interface Cms { entries: Entry[]; revisions: Revision[]; save: (e: Entry, note: string) => void; create: () => string }
const Ctx = createContext<Cms | null>(null);
const snap = ({ title, summary, body }: Entry) => ({ title, summary, body });
/** Changes live in memory and disappear on reload. */
export function CmsProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState(seed);
  const [revisions, setRevisions] = useState<Revision[]>(seed.map((x, i) => ({ id: seed.length - i, entry: x.id, title: x.title, who: 'Demo Content Manager', at: x.updated, note: 'First version', snapshot: snap(x) })));
  const v = useMemo<Cms>(() => ({
    entries, revisions,
    save: (x, note) => { setEntries((l) => l.map((o) => (o.id === x.id ? { ...x, updated: '2026-12-22' } : o))); setRevisions((r) => [{ id: r.length + 1, entry: x.id, title: x.title, who: 'Demo Content Manager', at: 'Just now', note, snapshot: snap(x) }, ...r]); },
    create: () => { const id = `new-post-${entries.length + 1}`; setEntries((l) => [e(id, 'Blog', '', 'Draft', '', '', '2026-12-22'), ...l].map((x) => (x.id === id ? { ...x, seoTitle: '' } : x))); return id; },
  }), [entries, revisions]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export const useCms = () => useContext(Ctx)!;
