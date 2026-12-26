import { planTitle } from '@simrayu/shop';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Card, Empty, Failed, Notice, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { useMark } from '@/features/esims/parts';
import { useEsims, type EsimView } from '@/features/esims/queries';
import { canTopUp, dataText } from '@/features/esims/status';
import { api } from '@/lib/api';
import { useMoney } from '@/lib/prefs';
import { color, shared, space } from '@/theme';

export default function TopUp() {
  const { id } = useLocalSearchParams<{ id: string }>(), list = useEsims(), e = list.list?.find((x) => x.id === id);
  if (!e) return <Screen bar="Add data">{list.isError ? <Failed what="We couldn’t load this eSIM" retry={() => void list.refetch()} /> : list.data ? <Cannot /> : <Shape height={120} count={3} />}</Screen>;
  return canTopUp(e, e.state) ? <Plans e={e} /> : <Screen bar="Add data"><Cannot slug={e.package.destination.slug} /></Screen>;
}
const Cannot = ({ slug }: { slug?: string }) => <Empty title="This eSIM can’t be topped up" action={<Button onPress={() => (slug ? router.push({ pathname: '/destinations/[slug]', params: { slug } }) : router.push('/explore'))}>Buy a new eSIM</Button>} />;
function Plans({ e }: { e: EsimView }) {
  const q = useQuery({ queryKey: ['top-ups', e.id], queryFn: () => api.topUps(e.id) }), money = useMoney(), d = useMark(e), data = dataText(e);
  return (
    <Screen bar="Add data" title={`Add data to your ${d.name} eSIM`} sub="There’s nothing new to install.">
      <Notice title={data.title}>{data.total ? `of ${data.total} GB on this eSIM` : undefined}</Notice>
      {q.isError ? <Failed what="We couldn’t load the plans" retry={() => void q.refetch()} /> : !q.data ? <Shape height={92} count={3} /> : !q.data.length ? <Cannot slug={d.slug} /> :
        [...q.data].sort((a, b) => a.price.USD - b.price.USD).map((p) => <Card key={p.id} style={[shared.row, { gap: space.m }]}><View style={shared.fill}><T as="title">{planTitle(p)}</T><T color={color.quiet}>for {p.days} days</T><T as="label" style={shared.figures}>{money(p.price)}</T></View><Button accessibilityLabel={`Add ${planTitle(p)} for ${p.days} days, ${money(p.price)}`} onPress={() => router.push({ pathname: '/checkout/[id]', params: { id: p.id, topup: e.order } })}>Add</Button></Card>)}
    </Screen>
  );
}
