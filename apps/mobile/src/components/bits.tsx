import { ChevronRight, CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react-native';
import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useCalm } from '@/lib/phone';
import { TOUCH, color, corner, shared, space } from '@/theme';
import { Button } from './button';
import { T } from './text';

export const Card = ({ children, style, tone = 'white' }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'white' | 'panel' | 'pine' }) =>
  <View style={[s.card, tone === 'white' && shared.soft, { backgroundColor: tone === 'white' ? color.white : tone === 'panel' ? color.panel : color.pine }, style]}>{children}</View>;

export function Section({ title, more, children }: { title: string; more?: { label: string; go: () => void }; children: ReactNode }) {
  return <View style={{ gap: space.m }}><View style={[shared.row, { gap: space.s }]}><T as="title" style={shared.fill}>{title}</T>{more && <Link onPress={more.go}>{more.label}</Link>}</View>{children}</View>;
}
export const Link = ({ children, onPress, label }: { children: string; onPress: () => void; label?: string }) =>
  <Pressable accessibilityRole="link" accessibilityLabel={label ?? children} onPress={onPress} style={({ pressed }) => [s.link, pressed && { opacity: 0.6 }]}><T as="label" color={color.forest} style={{ textDecorationLine: 'underline' }}>{children}</T></Pressable>;

export type Tone = 'good' | 'info' | 'warn' | 'bad' | 'neutral';
const tones = {
  good: { back: color.goodSoft, text: color.onGoodSoft, Icon: CircleCheck }, info: { back: color.infoSoft, text: color.info, Icon: Info }, neutral: { back: color.mist, text: color.quiet, Icon: Info },
  warn: { back: color.warningSoft, text: color.warning, Icon: TriangleAlert }, bad: { back: color.dangerSoft, text: color.danger, Icon: CircleAlert },
} as const;
/** Always an icon and a word, never colour alone. */
export function Badge({ tone, children }: { tone: Tone; children: string }) {
  const t = tones[tone];
  return <View style={[s.badge, { backgroundColor: t.back }]}><t.Icon size={15} color={t.text} /><T as="small" color={t.text} style={{ fontFamily: 'Inter_600SemiBold', flexShrink: 1 }}>{children}</T></View>;
}
export function Notice({ tone = 'neutral', title, children, action }: { tone?: Tone; title: string; children?: ReactNode; action?: ReactNode }) {
  const t = tones[tone], text = tone === 'neutral' ? color.pine : t.text;
  return <View accessibilityRole={tone === 'bad' ? 'alert' : undefined} style={[s.notice, { backgroundColor: tone === 'neutral' ? color.panel : t.back }]}><t.Icon size={22} color={text} style={{ marginTop: 1 }} /><View style={[shared.fill, { gap: space.xs }]}><T as="label" color={text}>{title}</T>{typeof children === 'string' ? <T>{children}</T> : children}{action}</View></View>;
}
export function Rows({ items }: { items: [string, string][] }) {
  return <View>{items.map(([k, v], i) => <View key={k} accessible style={[s.pair, i > 0 && s.top]}><T color={color.quiet} style={{ flexShrink: 0, maxWidth: '48%' }}>{k}</T><T as="label" style={[shared.fill, { textAlign: 'right' }]}>{v}</T></View>)}</View>;
}
/** A list of places to go, such as the ones on Profile. */
export function Menu({ items }: { items: { icon: ReactNode; label: string; note?: string; go: () => void; danger?: boolean }[] }) {
  return <Card style={{ paddingVertical: space.xs }}>{items.map((m, i) => <Fragment key={m.label}>{i > 0 && <View style={s.rule} />}<Pressable accessibilityRole="button" accessibilityLabel={m.note ? `${m.label}, ${m.note}` : m.label} onPress={m.go} style={({ pressed }) => [shared.row, s.item, pressed && { opacity: 0.6 }]}>{m.icon}<T as="label" color={m.danger ? color.danger : undefined} style={shared.fill}>{m.label}</T>{m.note && <T as="small" style={{ maxWidth: '45%', textAlign: 'right' }}>{m.note}</T>}<ChevronRight size={20} color={color.quiet} /></Pressable></Fragment>)}</Card>;
}
export function Empty({ title, children, action, icon }: { title: string; children?: string; action?: ReactNode; icon?: ReactNode }) {
  return <Card style={s.empty}>{icon}<T as="title" center>{title}</T>{children && <T center color={color.quiet}>{children}</T>}{action && <View style={{ alignSelf: 'stretch', gap: space.s, marginTop: space.s }}>{action}</View>}</Card>;
}
/** What happened, and a way to try again. */
export const Failed = ({ what, retry }: { what: string; retry: () => void }) => <Notice tone="bad" title={what} action={<Button kind="second" onPress={retry} style={{ alignSelf: 'flex-start', marginTop: space.s }}>Try again</Button>}>Check your connection and try again.</Notice>;

/** The shape of what is coming. */
export function Shape({ height = 72, count = 1 }: { height?: number; count?: number }) {
  const calm = useCalm(), glow = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (calm) return;
    const run = Animated.loop(Animated.sequence([0.45, 1].map((toValue) => Animated.timing(glow, { toValue, duration: 700, useNativeDriver: true }))));
    run.start(); return () => run.stop();
  }, [calm, glow]);
  return <View accessible accessibilityLabel="Loading" accessibilityRole="progressbar" style={{ gap: space.m }}>{Array.from({ length: count }, (_, i) => <Animated.View key={i} style={{ height, borderRadius: corner.card, backgroundColor: color.mint, opacity: glow }} />)}</View>;
}
/** Pick one of a few. */
export function Choices<V extends string>({ label, value, options, onChange, scroll }: { label: string; value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; scroll?: boolean }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[shared.wrap, { gap: space.s, flexWrap: scroll ? 'nowrap' : 'wrap' }]}>{options.map((o) => { const on = o.value === value; return <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={o.label} onPress={() => onChange(o.value)} style={[s.choice, { backgroundColor: on ? color.pine : color.white, borderColor: on ? color.pine : color.line }]}><T as="label" color={on ? color.white : color.pine} style={{ fontSize: 15 }}>{o.label}</T></Pressable>; })}</View>;
}
const s = StyleSheet.create({
  card: { borderRadius: corner.card, padding: space.edge },
  link: { minHeight: 44, justifyContent: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, borderRadius: corner.round, paddingHorizontal: 10, paddingVertical: 4 },
  notice: { flexDirection: 'row', gap: space.m, borderRadius: corner.card, padding: space.l },
  pair: { flexDirection: 'row', justifyContent: 'space-between', gap: space.l, paddingVertical: space.m },
  top: { borderTopWidth: 1, borderTopColor: color.line },
  rule: { height: 1, backgroundColor: color.line, marginLeft: 36 },
  item: { minHeight: 56, gap: space.m, paddingVertical: space.s },
  empty: { alignItems: 'center', gap: space.m, paddingVertical: space.xxl },
  choice: { minHeight: 44, paddingHorizontal: space.l, borderRadius: corner.round, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
export { TOUCH };
