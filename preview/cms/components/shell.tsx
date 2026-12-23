'use client';
import { CalendarClock, FileText, Globe2, History, HelpCircle, Home, Image, MessageSquareQuote, Search } from 'lucide-react';
import { AppShell } from '@simrayu/ui';
import { CmsProvider, useCms } from '@/lib/store';
function Frame({ children }: { children: React.ReactNode }) {
  const { entries } = useCms();
  return <AppShell product="Content" user="Demo Content Manager" banner="Earlier design, kept for reference. Nothing here changes the website. Edits reset when you reload." nav={[
    { label: 'Write', items: [{ href: '/', label: 'All content', icon: <FileText />, count: entries.filter((e) => e.status === 'In review').length }, { href: '/homepage', label: 'Homepage', icon: <Home /> }, { href: '/destinations', label: 'Destination pages', icon: <Globe2 /> }, { href: '/faqs', label: 'Questions', icon: <HelpCircle /> }, { href: '/testimonials', label: 'Testimonials', icon: <MessageSquareQuote /> }] },
    { label: 'Manage', items: [{ href: '/media', label: 'Media', icon: <Image /> }, { href: '/seo', label: 'Search listings', icon: <Search /> }, { href: '/schedule', label: 'Schedule', icon: <CalendarClock /> }, { href: '/revisions', label: 'Past versions', icon: <History /> }] },
  ]}>{children}</AppShell>;
}
export const Shell = ({ children }: { children: React.ReactNode }) => <CmsProvider><Frame>{children}</Frame></CmsProvider>;
