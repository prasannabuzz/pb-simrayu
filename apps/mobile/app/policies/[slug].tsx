import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Failed, Section, Shape } from '@/components/bits';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { api } from '@/lib/api';

export default function Policy() {
  const { slug } = useLocalSearchParams<{ slug: string }>(), q = useQuery({ queryKey: ['policy', slug], queryFn: () => api.policy(slug), staleTime: 600_000 }), p = q.data;
  if (!p) return <Screen bar="Policy">{q.isError ? <Failed what="We couldn’t load this page" retry={() => void q.refetch()} /> : <Shape height={300} />}</Screen>;
  return <Screen bar="Policy" title={p.title} sub={p.intro}>{p.sections.map(([t, b]) => <Section key={t} title={t}><T>{b}</T></Section>)}</Screen>;
}
