import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlaskConical } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { SwitchRow } from '@/components/switch-row';
import { T } from '@/components/text';
import { usePrefs } from '@/lib/prefs';
import { brand } from '@/theme/brand';
import { customer, useSample } from './server';

/** On every screen until real data arrives in M3. Pressing it changes what the samples show. */
export function SampleBar() {
  const [open, setOpen] = useState(false), s = useSample(), cache = useQueryClient(), intro = usePrefs((p) => p.setSeenIntro);
  const change = (x: Parameters<typeof s.set>[0]) => { s.set(x); void cache.resetQueries(); };
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Sample data. Nothing here is real." accessibilityHint="Opens settings for trying the app" onPress={() => setOpen(true)} style={c.bar}><FlaskConical size={14} color={brand.pine} /><T as="small" color={brand.pine} maxFontSizeMultiplier={1.6} style={c.text}>Sample data. Nothing here is real.</T></Pressable>
      <Sheet open={open} title="Trying the app" onClose={() => setOpen(false)}>
        <T>Plans, prices, orders and codes are invented. Nothing is sold, charged or sent.</T>
        <SwitchRow label="Signed in, with sample orders" on={!!s.customer} set={(on) => change({ customer: on ? customer : null })} />
        <SwitchRow label="No connection" on={s.offline} set={(offline) => change({ offline })} />
        <Button kind="second" onPress={() => { setOpen(false); intro(false); router.replace('/onboarding'); }}>Show the first pages again</Button>
        <Button kind="quiet" onPress={() => { s.reset(); void cache.resetQueries(); setOpen(false); }}>Start the samples again</Button>
      </Sheet>
    </>
  );
}
const c = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.lime, minHeight: 30, paddingHorizontal: 12, paddingVertical: 4 },
  text: { fontFamily: 'Inter_600SemiBold', fontSize: 13, lineHeight: 18 },
});
