import { formatMoney, methodName } from '@simrayu/shop';
import { useLocalSearchParams } from 'expo-router';
import { Image } from 'react-native';
import { Card, Empty, Failed, Notice, Rows, Shape } from '@/components/bits';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { paidStage, useOrder } from '@/features/orders/queries';
import { day } from '@/lib/dates';
import { space } from '@/theme';
import { logo } from '@/theme/logo';

export default function Receipt() {
  const { number } = useLocalSearchParams<{ number: string }>(), q = useOrder(number), o = q.data, last = o?.payments[0];
  if (q.isError && !o) return <Screen bar="Receipt"><Failed what="We couldn’t load the receipt" retry={() => void q.refetch()} /></Screen>;
  if (!o) return <Screen bar="Receipt"><Shape height={420} /></Screen>;
  if (!paidStage(o)) return <Screen bar="Receipt"><Empty title="No receipt yet">It appears here once the payment is confirmed.</Empty></Screen>;
  return (
    <Screen bar="Receipt">
      {o.environment !== 'production' && <Notice tone="warn" title="Test receipt">No money was paid.</Notice>}
      <Card style={{ gap: space.m }}><Image accessibilityLabel="SIMrayu" source={logo} style={{ width: 138, height: 37 }} resizeMode="contain" /><T as="title">Receipt for {o.number}</T>
        <Rows items={[['Date', day(o.createdAt)], ['Plan', `${o.package.title}, ${o.package.days} days`], ['Name', o.name ?? ''], ['Email', o.email], ['Paid with', last ? methodName(last.method) : ''], ...(o.discountMinor ? [['Discount', formatMoney(o.discountMinor, o.currency)] as [string, string]] : []), ['Total, tax and fees included', formatMoney(o.totalMinor, o.currency)]]} /></Card>
      <T as="small">This is a receipt, not a tax invoice.</T>
    </Screen>
  );
}
