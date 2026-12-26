import { Check, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { initialWindowMetrics } from 'react-native-safe-area-context';
import { useCalm } from '@/lib/phone';
import { color, corner, shared, space } from '@/theme';
import { IconButton } from './button';
import { T } from './text';

// The phone's own edge. A tab screen would also count the tab bar, which the sheet covers.
const edge = initialWindowMetrics?.insets.bottom ?? 0;
/** Opens from the bottom, within reach of a thumb. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const calm = useCalm();
  return (
    <Modal visible={open} transparent animationType={calm ? 'fade' : 'slide'} onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={s.over} behavior="padding">
        <Pressable accessible={false} importantForAccessibility="no" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View accessibilityViewIsModal style={[s.sheet, { paddingBottom: edge + space.m }]}>
          <View style={[shared.row, { paddingLeft: space.edge, paddingRight: space.s }]}><T as="heading" style={shared.fill}>{title}</T><IconButton name="Close" onPress={onClose}><X size={24} color={color.pine} /></IconButton></View>
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.edge, paddingBottom: space.s, gap: space.m }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export interface Option<V extends string> { value: V; label: string; note?: string; mark?: ReactNode }
/** A list to pick one answer from. */
export function Pick<V extends string>({ options, value, onPick }: { options: Option<V>[]; value?: V; onPick: (v: V) => void }) {
  return <View accessibilityRole="radiogroup">{options.map((o) => { const on = o.value === value; return <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={o.note ? `${o.label}, ${o.note}` : o.label} onPress={() => onPick(o.value)} style={({ pressed }) => [shared.row, s.row, (on || pressed) && { backgroundColor: color.mint }]}>{o.mark}<View style={shared.fill}><T as="label">{o.label}</T>{o.note && <T as="small" color={on ? color.pine : undefined}>{o.note}</T>}</View>{on && <Check size={22} color={color.forest} />}</Pressable>; })}</View>;
}
const s = StyleSheet.create({
  over: { flex: 1, justifyContent: 'flex-end', backgroundColor: color.shade },
  sheet: { backgroundColor: color.white, borderTopLeftRadius: corner.sheet, borderTopRightRadius: corner.sheet, paddingTop: space.m, maxHeight: '85%', width: '100%', maxWidth: 640, alignSelf: 'center' },
  row: { minHeight: 56, gap: space.m, paddingHorizontal: space.m, paddingVertical: space.s, marginHorizontal: -space.m, borderRadius: corner.input },
});
