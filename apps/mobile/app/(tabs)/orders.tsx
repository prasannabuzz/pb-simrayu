import { useState } from 'react';
import { router } from 'expo-router';
import { Choices, Empty, Failed, Notice, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { FindOrder, SignInFirst } from '@/features/account/parts';
import { useCustomer } from '@/features/account/queries';
import { OrderRow } from '@/features/orders/parts';
import { useOrders } from '@/features/orders/queries';
import type { OrderLine } from '@simrayu/shop';

type Show = 'all' | 'open' | 'done';
const open = (o: OrderLine) => ['awaiting_payment', 'checking_payment', 'payment_not_completed', 'preparing', 'refund_in_progress', 'cannot_deliver'].includes(o.stage);
export default function Orders() {
  const q = useOrders(), customer = useCustomer(), [show, setShow] = useState<Show>('all'), all = q.data ?? [], list = all.filter((o) => show === 'all' || open(o) === (show === 'open'));
  return (
    <Screen tab title="Orders" refresh={{ busy: q.isRefetching && !q.isPending, go: () => void q.refetch() }}>
      {q.isError && !q.data ? <Failed what="We couldn’t load your orders" retry={() => void q.refetch()} /> : !q.data ? <Shape height={150} count={3} /> : <>
        {q.isError && <Notice tone="warn" title="Showing what we had last">We can’t reach SIMrayu right now.</Notice>}
        {all.length > 0 && <Choices label="Show" value={show} onChange={setShow} options={[{ value: 'all', label: 'All' }, { value: 'open', label: 'In progress' }, { value: 'done', label: 'Finished' }]} />}
        {list.map((o) => <OrderRow key={o.number} o={o} />)}
        {!list.length && (all.length ? <Empty title="Nothing here" /> : customer ? <Empty title="No orders yet" action={<Button onPress={() => router.push('/explore')}>Find a plan</Button>} /> : <SignInFirst title="Sign in to see your orders">Orders you place in the app as a guest also appear here, on this phone.</SignInFirst>)}
        {!customer && <FindOrder />}</>}
    </Screen>
  );
}
