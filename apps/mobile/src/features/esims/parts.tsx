import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Bars, barsFor } from '@/components/bars';
import { Badge } from '@/components/bits';
import { Button } from '@/components/button';
import { PlaceMark } from '@/components/place-mark';
import { Scene } from '@/components/scene';
import { T } from '@/components/text';
import { isTest } from '@/features/orders/queries';
import { usePlace } from '@/features/shop/queries';
import { ago } from '@/lib/dates';
import { color, corner, shared, space } from '@/theme';
import type { EsimView } from './queries';
import { canTopUp, dataText, states, timeText } from './status';

export const openEsim = (id: string) => router.push({ pathname: '/esims/[id]', params: { id } });
export const openInstall = (id: string) => router.push({ pathname: '/esims/[id]/install', params: { id } });
export const openTopUp = (id: string) => router.push({ pathname: '/esims/[id]/top-up', params: { id } });
export const useMark = (e: EsimView) => usePlace(e.package.destination.slug) ?? { slug: e.package.destination.slug, name: e.package.destination.name, code: e.package.destination.iso2 ?? undefined, covers: undefined };

export function DataBars({ e, dark, height }: { e: EsimView; dark?: boolean; height?: number }) {
  const { left, total } = dataText(e);
  return left !== null && total ? <Bars on={barsFor(left, total)} label={`${left} of ${total} GB left`} dark={dark} height={height} /> : null;
}
/** Home opens with this: the current eSIM and its next step. */
export function EsimHero({ e }: { e: EsimView }) {
  const d = useMark(e), data = dataText(e), st = states[e.state], live = e.state === 'active';
  return (
    <View style={s.hero}>
      <Scene place={d.code ?? d.slug} height={92} />
      <View style={{ padding: space.edge, gap: space.m }}>
        <View style={[shared.row, { gap: space.m }]}><PlaceMark d={d} size={32} /><T as="heading" color={color.white} style={shared.fill}>{d.name}</T></View><View style={[shared.row, { gap: space.s, flexWrap: 'wrap' }]}><Badge tone={st.tone}>{st.label}</Badge>{isTest(e) && <Badge tone="neutral">Test</Badge>}</View>
        <View><T as="display" color={color.white}>{live || e.state === 'used_up' ? data.title : e.state === 'preparing' ? 'Getting your eSIM ready' : e.state === 'said' ? 'Ready for when you land' : e.state === 'checking' || e.state === 'unknown' ? 'Your eSIM' : 'Your eSIM is ready'}</T><T color={color.mint}>{live && data.total ? `of ${data.total} GB. ${timeText(e)}.` : `${data.total ? `${data.total} GB` : 'Unlimited data'} for ${e.package.days} days`}</T></View>
        {live && <DataBars e={e} dark height={52} />}
        {live && e.usage && <T as="small" color={color.mint}>Updated {ago(e.usage.checkedAt)}</T>}
        {e.state === 'preparing' ? <Button kind="dark" big onPress={() => router.push({ pathname: '/orders/[number]', params: { number: e.order } })}>See progress</Button> : (e.state === 'ready' || e.state === 'locked') ? <Button kind="dark" big onPress={() => openInstall(e.ref)}>Install it</Button> : <Button kind="dark" big onPress={() => openEsim(e.ref)}>{e.state === 'said' ? 'What to do when you land' : 'See this eSIM'}</Button>}
      </View>
    </View>
  );
}
export function EsimCard({ e }: { e: EsimView }) {
  const d = useMark(e), data = dataText(e), st = states[e.state], shows = e.state === 'active' || e.state === 'used_up';
  return (
    <View style={[shared.soft, s.card]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${isTest(e) ? 'Test. ' : ''}${d.name}. ${st.label}. ${data.title}. ${shows ? timeText(e) : `${e.package.days} days`}`} onPress={() => openEsim(e.ref)} style={({ pressed }) => [{ gap: space.m }, pressed && { opacity: 0.75 }]}>
        <View style={[shared.row, { gap: space.m }]}><PlaceMark d={d} /><T as="heading" style={shared.fill}>{d.name}</T></View><View style={[shared.row, { gap: space.s, flexWrap: 'wrap' }]}><Badge tone={st.tone}>{st.label}</Badge>{isTest(e) && <Badge tone="neutral">Test</Badge>}</View>
        {shows && <DataBars e={e} height={36} />}
        <T><T as="label">{shows ? data.title : data.total ? `${data.total} GB` : 'Unlimited data'}</T>{`, ${shows ? timeText(e).toLowerCase() : `${e.package.days} days`}`}</T>
      </Pressable>
      {(e.state === 'ready' || (canTopUp(e, e.state) && shows)) && <View style={[shared.row, { gap: space.s, flexWrap: 'wrap' }]}>{e.state === 'ready' && <Button onPress={() => openInstall(e.ref)}>Install</Button>}{canTopUp(e, e.state) && shows && <Button kind="second" onPress={() => openTopUp(e.ref)}>Add data</Button>}</View>}
    </View>
  );
}
const s = StyleSheet.create({ hero: { backgroundColor: color.pine, borderRadius: corner.sheet, overflow: 'hidden' }, card: { backgroundColor: color.white, borderRadius: corner.card, padding: space.edge, gap: space.l } });
