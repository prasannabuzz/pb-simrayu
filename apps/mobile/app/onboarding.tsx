import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { Bars } from '@/components/bars';
import { Scene } from '@/components/scene';
import { TestBar } from '@/components/screen';
import { T } from '@/components/text';
import { usePrefs } from '@/lib/prefs';
import { color, shared, space } from '@/theme';
import { logo } from '@/theme/logo';

const pages = [
  ['sg', 'Find your plan', 'Tell us where you’re going. We suggest a plan, and show the full price in rupees.'],
  ['bt', 'Install it at home', 'Do it on Wi-Fi before you leave. Your Nepali SIM stays in the phone.'],
  ['th', 'Land and connect', 'Switch the eSIM on when you arrive. See the data you have left, and add more if the plan allows it.'],
] as const;
/** Three short pages, shown once. Every one can be skipped. */
export default function Onboarding() {
  const { width, height } = useWindowDimensions(), safe = useSafeAreaInsets(), [at, setAt] = useState(0), list = useRef<{ scrollTo: (x: { x: number; animated: boolean }) => void }>(null), seen = usePrefs((p) => p.setSeenIntro), last = at === pages.length - 1;
  const leave = (to: '/' | '/sign-in') => { seen(true); router.replace('/'); if (to !== '/') router.push(to); };
  return (
    <View style={[s.page, { paddingTop: safe.top, paddingBottom: safe.bottom + space.m }]}>
      <TestBar />
      <View style={[shared.row, s.top]}><Image accessibilityLabel="SIMrayu" source={logo} style={s.logo} resizeMode="contain" /><Button kind="quiet" onPress={() => leave('/')}>Skip</Button></View>
      <ScrollView ref={list as never} horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={shared.fill} onMomentumScrollEnd={(e) => setAt(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {pages.map(([place, title, text], i) => <ScrollView key={title} style={{ width }} contentContainerStyle={s.one} accessibilityElementsHidden={i !== at} importantForAccessibility={i === at ? 'auto' : 'no-hide-descendants'}><Scene place={place} height={Math.min(300, height * 0.34)} style={s.scene} /><T as="display" style={{ marginTop: space.xl }}>{title}</T><T style={{ fontSize: 18, lineHeight: 27 }} color={color.quiet}>{text}</T></ScrollView>)}
      </ScrollView>
      <View style={s.foot}><View style={{ width: 64 }}><Bars on={at + 1} of={3} height={26} label={`Page ${at + 1} of 3`} /></View>
        <Button big onPress={() => (last ? leave('/') : (setAt(at + 1), list.current?.scrollTo({ x: width * (at + 1), animated: true })))}>{last ? 'Start' : 'Next'}</Button><Button kind="quiet" onPress={() => leave('/sign-in')}>I have an account</Button></View>
    </View>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.mist }, top: { justifyContent: 'space-between', paddingLeft: space.edge, paddingRight: space.xs, minHeight: 60 }, logo: { width: 132, height: 36 },
  one: { paddingHorizontal: space.edge, gap: space.m, paddingTop: space.m }, scene: { borderRadius: 28 }, foot: { paddingHorizontal: space.edge, gap: space.s, alignItems: 'stretch', paddingTop: space.m },
});
