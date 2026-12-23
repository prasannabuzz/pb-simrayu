'use client';
import { CalendarClock, FileText, Globe2, History, HelpCircle, Home, Image, MessageSquareQuote, Search } from 'lucide-react';
import { AppShell, type Hit } from '@simrayu/kit/portal';
import { CmsProvider, useCms } from '@/lib/store';
function Frame({ children }: { children: React.ReactNode }) {
  const { entries } = useCms();
  const hits = (q: string): Hit[] => entries.filter((e) => e.title.toLowerCase().includes(q)).map((e) => ({ href: `/content/${e.id}`, label: e.title, note: `${e.type}, ${e.status.toLowerCase()}` }));
  return <AppShell product="Content" user="Demo Content Manager" search={{ label: 'Find a page, post or policy', hits }} banner="Prototype. Nothing here changes the website. Edits reset when you reload." nav={[
    { label: 'Write', items: [{ href: '/', label: 'All content', tab: 'Content', icon: <FileText />, count: entries.filter((e) => e.status === 'In review').length }, { href: '/homepage', label: 'Homepage', tab: 'Homepage', icon: <Home /> }, { href: '/destinations', label: 'Destination pages', icon: <Globe2 /> }, { href: '/faqs', label: 'Questions', tab: 'Questions', icon: <HelpCircle /> }, { href: '/testimonials', label: 'Testimonials', icon: <MessageSquareQuote /> }] },
    { label: 'Manage', items: [{ href: '/media', label: 'Media', icon: <Image /> }, { href: '/seo', label: 'Search listings', icon: <Search /> }, { href: '/schedule', label: 'Schedule', tab: 'Schedule', icon: <CalendarClock /> }, { href: '/revisions', label: 'Past versions', icon: <History /> }] },
  ]}>{children}</AppShell>;
}
export const Shell = ({ children }: { children: React.ReactNode }) => <CmsProvider><Frame>{children}</Frame></CmsProvider>;
