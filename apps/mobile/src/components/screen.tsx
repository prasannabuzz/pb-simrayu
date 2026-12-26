import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, X } from 'lucide-react-native';
import { useCallback, type ComponentProps, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTyping } from '@/lib/phone';
import { SampleBar } from '@/sample/bar';
import { color, shared, space } from '@/theme';
import { IconButton } from './button';
import { T } from './text';

/** Goes back, or Home when a link opened this screen directly. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

interface Props {
  children: ReactNode; title?: string; /** Shown in the bar at the top. Leave out on tabs, which open with a large title. */
  bar?: string; close?: boolean; onBack?: () => void; right?: ReactNode; sub?: string;
  /** Stays in view at the bottom: the main button of a buying screen. Hidden while typing, to leave room for the form. */
  foot?: ReactNode; tab?: boolean; refresh?: { busy: boolean; go: () => void }; scroll?: ComponentProps<typeof ScrollView>['ref'];
}
/** Every screen: the sample bar, a bar with Back, the content and, if there is one, the main button. */
export function Screen({ children, title, sub, bar, close, onBack, right, foot, tab, refresh, scroll }: Props) {
  const safe = useSafeAreaInsets(), typing = useTyping(), Icon = close ? X : ArrowLeft;
  // Android's own Back button does the same as the arrow.
  useFocusEffect(useCallback(() => { if (!onBack) return; const b = BackHandler.addEventListener('hardwareBackPress', () => { onBack(); return true; }); return () => b.remove(); }, [onBack]));
  return (
    <View style={[s.page, { paddingTop: safe.top }]}>
      <SampleBar />
      {!tab && <View style={[shared.row, s.bar]}><IconButton name={close ? 'Close' : 'Back'} onPress={onBack ?? goBack}><Icon size={24} color={color.pine} /></IconButton><T as="label" numberOfLines={1} style={s.name}>{bar ?? ''}</T><View style={s.right}>{right}</View></View>}
      <KeyboardAvoidingView style={shared.fill} behavior="padding">
        <ScrollView ref={scroll} style={shared.fill} contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" refreshControl={refresh && <RefreshControl refreshing={refresh.busy} onRefresh={refresh.go} tintColor={color.forest} />}
          contentContainerStyle={[s.body, tab && { paddingTop: space.l }, { paddingBottom: foot ? space.xl : space.xxl + safe.bottom + (tab ? 64 : 0) }]}>
          {title && <View style={[shared.row, { alignItems: 'flex-start' }]}><View style={shared.fill}><T as="display">{title}</T>{sub && <T color={color.quiet} style={{ marginTop: space.s }}>{sub}</T>}</View>{tab && right}</View>}
          {children}
        </ScrollView>
        {foot && !typing && <View style={[s.foot, shared.soft, { paddingBottom: Math.max(safe.bottom, space.m) }]}>{foot}</View>}
      </KeyboardAvoidingView>
    </View>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.mist },
  bar: { minHeight: 52, paddingHorizontal: space.s },
  name: { flex: 1, textAlign: 'center' },
  right: { minWidth: 48, alignItems: 'flex-end' },
  body: { paddingHorizontal: space.edge, paddingTop: space.xs, gap: space.xl, width: '100%', maxWidth: 640, alignSelf: 'center' },
  foot: { backgroundColor: color.white, paddingHorizontal: space.edge, paddingTop: space.m, gap: space.s },
});
