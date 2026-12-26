import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Empty, Failed, Section, Shape } from '@/components/bits';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { ApiError, api } from '@/lib/api';

export default function Policy() {
  const { slug } = useLocalSearchParams<{ slug: string }>(), q = useQuery({ queryKey: ['policy', slug], queryFn: () => api.policy(slug), staleTime: 600_000 }), p = q.data;
  if (!p) return <Screen bar="Policy">{q.error instanceof ApiError && q.error.status === 404 ? <Empty title="This page isn’t ready yet">A lawyer is still checking this text. We’ll publish it here before we open.</Empty> : q.isError ? <Failed what="We couldn’t load this page" retry={() => void q.refetch()} /> : <Shape height={300} />}</Screen>;
  return <Screen bar="Policy" title={p.title} sub={p.intro}>{p.sections.map((x, i) => x.heading ? <Section key={i} title={x.heading}>{x.text.map((t, j) => <T key={j}>{t}</T>)}</Section> : x.text.map((t, j) => <T key={`${i}-${j}`}>{t}</T>))}</Screen>;
}
