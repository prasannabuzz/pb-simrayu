import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { Badge, Card, Failed, Notice, Section, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { SignInFirst } from '@/features/account/parts';
import { useCustomer } from '@/features/account/queries';
import { Numbered } from '@/features/help/parts';
import { api, messageOf } from '@/lib/api';
import { testShop, webUrl } from '@/lib/config';
import { day } from '@/lib/dates';
import { color, shared, space } from '@/theme';

const states = { ready: ['Ready to use', 'good'], used: ['Used', 'neutral'], ended: ['Ended', 'neutral'] } as const;
export default function Invite() {
  const me = useCustomer(), q = useQuery({ queryKey: ['friends'], queryFn: api.friends, enabled: !!me }), f = q.data, cache = useQueryClient(), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const start = async () => { setBusy(true); setErr(''); try { cache.setQueryData(['friends'], await api.startFriends()); } catch (e) { setErr(messageOf(e)); } setBusy(false); };
  if (!me) return <Screen bar="Invite friends"><SignInFirst title="Sign in to invite friends">Your code belongs to your account.</SignInFirst></Screen>;
  if (!f) return <Screen bar="Invite friends">{q.isError ? <Failed what="We couldn’t load your code" retry={() => void q.refetch()} /> : <Shape height={220} />}</Screen>;
  return (
    <Screen bar="Invite friends" title="Invite friends" sub={f.on ? `They get ${f.friendPercent}% off their first eSIM. You get ${f.rewardPercent}% off your next one.` : undefined}>
      {f.on && f.code ? <Card style={{ gap: space.m }}><T color={color.quiet}>Your code</T><T as="title" selectable>{f.code}</T><Button big onPress={() => void Share.share({ message: `${f.friendPercent}% off your first travel eSIM from SIMrayu. Use my link: ${webUrl}/friend/${f.code}${testShop ? ' (A test shop: nothing is really sold.)' : ''}` }).catch(() => {})}>Share</Button></Card> : f.on ? <Card style={{ gap: space.m }}><T>Get a code of your own to share.</T>{err !== '' && <Notice tone="bad" title={err} />}<Button big busy={busy} onPress={() => void start()}>Get my code</Button></Card> : <Notice title="Friend codes aren’t available right now">Discounts you already earned still work.</Notice>}
      {f.rewards.length > 0 && <Section title="Your discounts">{f.rewards.map((r) => <Card key={r.code} style={{ gap: space.s }}><View style={[shared.row, { justifyContent: 'space-between', gap: space.s }]}><T as="heading">{r.percent}% off</T><Badge tone={states[r.state][1]}>{states[r.state][0]}</Badge></View><T selectable>{r.code}</T><T as="small">Until {day(r.endsAt)}</T></Card>)}</Section>}
      <Section title="How it works"><Card><Numbered steps={['Your friend’s code works once, on their first order.', `We email your discount ${f.holdDays} days after they pay, once their eSIM is delivered and the order wasn’t refunded.`, `You can earn up to ${f.maxPerYear} discounts in a year.`]} /></Card><T as="small">We never tell you who used your code or what they bought.</T></Section>
    </Screen>
  );
}
