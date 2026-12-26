import { useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Empty, Failed, Link, Shape } from '@/components/bits';
import { IconButton } from '@/components/button';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { SignInFirst } from '@/features/account/parts';
import { useCustomer, useMessages } from '@/features/account/queries';
import { api } from '@/lib/api';
import { ago } from '@/lib/dates';
import { color, corner, shared, space } from '@/theme';

export default function Notifications() {
  const me = useCustomer(), q = useMessages(), cache = useQueryClient(), unread = q.data?.some((m) => !m.read), read = () => { api.readAll(); void cache.invalidateQueries({ queryKey: ['messages'] }); };
  return (
    <Screen bar="Messages" right={me ? <IconButton name="Message settings" onPress={() => router.push('/account/messages')}><Settings size={22} color={color.pine} /></IconButton> : undefined}>
      {!me ? <SignInFirst title="Sign in to see your messages">Without an account, we email you about each order.</SignInFirst> : q.isError && !q.data ? <Failed what="We couldn’t load your messages" retry={() => void q.refetch()} /> : !q.data ? <Shape count={3} height={96} /> : !q.data.length ? <Empty title="No messages yet">We’ll tell you here when an eSIM is ready or your data is running low.</Empty> :
        <View style={{ gap: space.m }}>{unread && <Link onPress={read}>Mark all as read</Link>}{q.data.map((m) => <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`${m.read ? '' : 'New. '}${m.title}. ${m.body} ${ago(m.at)}`} onPress={() => router.push(m.to as Href)} style={({ pressed }) => [shared.soft, { flexDirection: 'row', gap: space.m, backgroundColor: color.white, borderRadius: corner.card, padding: space.l }, pressed && { opacity: 0.75 }]}><View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 7, backgroundColor: m.read ? 'transparent' : color.emerald }} /><View style={[shared.fill, { gap: 2 }]}><T as="label">{m.title}</T><T>{m.body}</T><T as="small">{m.read ? '' : 'New, '}{ago(m.at)}</T></View></Pressable>)}</View>}
    </Screen>
  );
}
