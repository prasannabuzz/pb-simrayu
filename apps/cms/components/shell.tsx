'use client';
import { CalendarClock, FileText, Globe2, HelpCircle, Home, MessageSquareText, Quote, Search } from 'lucide-react';
import { AppShell, StaffGate, api, useApi, useStaff, type Hit } from '@simrayu/kit/portal';
import { editorOf, statusName, typeName, type Row, type Testimonials } from '@/lib/types';
const find = async (q: string): Promise<Hit[]> => (await api<Row[]>('/cms/entries')).filter((r) => r.title.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6).map((r) => ({ href: editorOf(r), label: r.title, note: `${typeName[r.type]}, ${statusName[r.status].toLowerCase()}` }));
function Frame({ children }: { children: React.ReactNode }) {
  const needs = 'content.view', { data } = useApi<Row[]>(useStaff().can(needs) ? '/cms/entries?status=in_review' : null), { data: said } = useApi<Testimonials>(useStaff().can(needs) ? '/cms/testimonials' : null);
  return <AppShell product="Content" search={{ label: 'Find a page, post or policy', find }} nav={[
    { label: 'Write', items: [{ href: '/', label: 'All content', tab: 'Content', icon: <FileText />, count: data?.length, needs }, { href: '/homepage', label: 'Homepage', tab: 'Homepage', icon: <Home />, needs }, { href: '/faqs', label: 'Questions', tab: 'Questions', icon: <HelpCircle />, needs }, { href: '/destinations', label: 'Destination pages', icon: <Globe2 />, needs }, { href: '/testimonials', label: 'Testimonials', icon: <Quote />, count: said?.items.filter((x) => !x.publishedAt).length, needs }, { href: '/feedback', label: 'Feedback', icon: <MessageSquareText />, needs }] },
    { label: 'Manage', items: [{ href: '/schedule', label: 'Schedule', tab: 'Schedule', icon: <CalendarClock />, needs }, { href: '/seo', label: 'Search listings', icon: <Search />, needs }] },
  ]}>{children}</AppShell>;
}
export const Shell = ({ apiUrl, children }: { apiUrl: string; children: React.ReactNode }) => <StaffGate apiUrl={apiUrl} product="Content"><Frame>{children}</Frame></StaffGate>;
