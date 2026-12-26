'use client';
import { Badge, Load, PageHead, ServerTable, Stat, day, useApi } from '@simrayu/kit/portal';
import type { FeedbackLine } from '@/lib/types';

const stars = (n: number) => ({ value: String(n), label: n === 1 ? '1 star' : `${n} stars` });
export default function Page() {
  const summary = useApi<{ count: number; average: number | null }>('/cms/feedback/summary');
  return (
    <><PageHead title="Feedback">What customers said after a trip. It is private, unless they agreed to share it. Then it also waits under Testimonials.</PageHead>
      <Load from={summary}>{(s) => <div className="mb-6 grid gap-4 sm:grid-cols-2"><Stat label="Average rating" value={s.average === null ? '–' : `${s.average.toFixed(1)} of 5`} /><Stat label="Answers" value={String(s.count)} /></div>}</Load>
      <ServerTable<FeedbackLine> path="/cms/feedback" label="Feedback" rowKey={(f) => f.id} empty="No feedback yet." filters={[{ label: 'Rating', param: 'rating', options: [5, 4, 3, 2, 1].map(stars) }]} columns={[
        { key: 'rating', header: 'Rating', cell: (f) => `${f.rating} of 5` },
        { key: 'text', header: 'Comment', wide: true, cell: (f) => (f.text ? <span className="whitespace-pre-line [overflow-wrap:anywhere]">{f.text}</span> : <span className="text-muted">None</span>) },
        { key: 'place', header: 'Trip', cell: (f) => f.place },
        { key: 'order', header: 'Order', cell: (f) => f.order },
        { key: 'date', header: 'Sent', cell: (f) => day(f.createdAt) },
        { key: 'shared', header: 'Testimonial', cell: (f) => (f.testimonial ? <Badge tone={f.testimonial === 'published' ? 'good' : 'info'}>{f.testimonial === 'published' ? 'Published' : 'Waiting for approval'}</Badge> : 'No') },
      ]} /></>
  );
}
