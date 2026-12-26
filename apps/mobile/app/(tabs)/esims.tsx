import { router } from 'expo-router';
import { useState } from 'react';
import { Choices, Empty, Failed, Notice, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { FindOrder, SignInFirst } from '@/features/account/parts';
import { useCustomer } from '@/features/account/queries';
import { EsimCard } from '@/features/esims/parts';
import { useEsims, type EsimView } from '@/features/esims/queries';
import { ended } from '@/features/esims/status';

type Show = 'all' | 'ready' | 'active' | 'ended';
const fits: Record<Show, (e: EsimView) => boolean> = { all: () => true, ready: (e) => ['ready', 'said', 'preparing', 'unknown', 'locked', 'checking'].includes(e.state), active: (e) => e.state === 'active', ended: (e) => ended(e.state) };
export default function Esims() {
  const q = useEsims(), customer = useCustomer(), [show, setShow] = useState<Show>('all'), all = q.list ?? [], list = all.filter(fits[show]);
  return (
    <Screen tab title="My eSIMs" refresh={{ busy: q.isRefetching && !q.isPending, go: q.refetch }}>
      {q.isError && !q.data ? <Failed what="We couldn’t load your eSIMs" retry={q.refetch} /> : !q.data ? <Shape height={180} count={3} /> : <>
        {q.isError && <Notice tone="warn" title="Showing what we had last">We can’t reach SIMrayu right now.</Notice>}
        {all.length > 0 && <Choices label="Show" value={show} onChange={setShow} options={[{ value: 'all', label: 'All' }, { value: 'ready', label: 'Ready' }, { value: 'active', label: 'Active' }, { value: 'ended', label: 'Ended' }]} />}
        {list.map((e) => <EsimCard key={e.ref} e={e} />)}
        {!list.length && (all.length ? <Empty title={show === 'active' ? 'No eSIM in use' : 'Nothing here'} /> : customer ? <Empty title="No eSIMs yet" action={<Button onPress={() => router.push('/explore')}>Find a plan</Button>}>{`Bought before signing up? Orders made with ${customer.email} join your account.`}</Empty> : <SignInFirst title="Sign in to see your eSIMs">eSIMs you buy in the app as a guest also appear here, on this phone.</SignInFirst>)}
        {!customer && <FindOrder />}</>}
    </Screen>
  );
}
