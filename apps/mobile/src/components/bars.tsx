import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { useCalm } from '@/lib/phone';
import { color, shared } from '@/theme';

/** The logo's rising bars. They show an amount, and always sit beside words that say the same. */
export function Bars({ on, of = 10, height = 44, label, dark }: { on: number; of?: number; height?: number; label: string; dark?: boolean }) {
  const calm = useCalm(), rise = useRef(new Animated.Value(calm ? 1 : 0.4)).current;
  useEffect(() => { Animated.timing(rise, { toValue: 1, duration: calm ? 0 : 250, useNativeDriver: true }).start(); }, [calm, rise]);
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={[shared.row, { height, alignItems: 'flex-end', gap: of > 6 ? 5 : 7 }]}>{Array.from({ length: of }, (_, i) => <Animated.View key={i} style={{ flex: 1, height: `${28 + (72 * i) / Math.max(1, of - 1)}%`, borderRadius: 4, backgroundColor: i < on ? (dark ? color.lime : color.emerald) : dark ? 'rgba(255,255,255,0.18)' : color.mint, transform: [{ scaleY: i < on ? rise : 1 }], transformOrigin: 'bottom' }} />)}</View>;
}
/** How many of ten bars to fill. Any data left shows at least one. */
export const barsFor = (left: number, total: number) => (total > 0 ? Math.min(10, Math.ceil((left / total) * 10)) : 0);
