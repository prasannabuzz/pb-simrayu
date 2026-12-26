import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { TOUCH, color, corner, space } from '@/theme';
import { T } from './text';

const kinds = {
  main: { back: color.forest, down: color.pine, text: color.white },
  second: { back: color.mint, down: color.mintDown, text: color.pine },
  dark: { back: color.buy, down: color.buyDown, text: color.onBuy }, // on Pine
  quiet: { back: 'transparent', down: color.mint, text: color.forest },
  danger: { back: color.dangerSoft, down: '#f9d5d1', text: color.danger },
} as const;
interface Props extends Omit<PressableProps, 'children' | 'style'> { children: string; kind?: keyof typeof kinds; icon?: ReactNode; busy?: boolean; big?: boolean; style?: StyleProp<ViewStyle> }
export function Button({ children, kind = 'main', icon, busy, big, disabled, style, ...p }: Props) {
  const k = kinds[kind], off = disabled || busy;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={children} accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} {...p}
      style={({ pressed }) => [s.box, big && s.big, { backgroundColor: pressed ? k.down : k.back }, disabled && !busy && s.off, style]}>
      {busy ? <ActivityIndicator color={k.text} /> : icon}
      <T as="label" color={k.text} center style={s.text}>{children}</T>
    </Pressable>
  );
}
/** A picture that does something. The name is read aloud. */
export function IconButton({ name, children, badge, style, ...p }: Omit<PressableProps, 'children' | 'style'> & { name: string; children: ReactNode; badge?: boolean; style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={name} hitSlop={4} {...p} style={({ pressed }) => [s.icon, pressed && { backgroundColor: color.mint }, style]}>{children}{badge && <View style={s.badge} />}</Pressable>;
}
const s = StyleSheet.create({
  box: { minHeight: TOUCH, paddingHorizontal: 20, paddingVertical: 11, borderRadius: corner.round, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  big: { minHeight: 56, paddingHorizontal: space.xl },
  off: { opacity: 0.45 },
  text: { flexShrink: 1 },
  icon: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 11, right: 11, width: 11, height: 11, borderRadius: 6, backgroundColor: color.emerald, borderWidth: 2, borderColor: color.mist },
});
