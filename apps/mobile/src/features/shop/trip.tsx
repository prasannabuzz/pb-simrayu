import { lengthText, lengths, planTitle, suggest, uses, verdict, type Place, type Plan, type UseId } from '@simrayu/shop';
import { ChevronDown } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { PlaceMark } from '@/components/place-mark';
import { Pick, Sheet } from '@/components/sheet';
import { T } from '@/components/text';
import { usePrefs } from '@/lib/prefs';
import { color, font, shared, space } from '@/theme';

type Open = 'place' | 'days' | 'use' | null;
const daysOptions = lengths.map((l) => ({ value: String(l.days), label: lengthText(l.days), note: l.days > 30 ? undefined : `${l.days} days` }));
const useOptions = uses.map((u) => ({ value: u.id, label: u.label, note: `about ${u.perDay} GB a day` }));

/** "I'm going to Thailand for a week, mostly for maps and messages." The words open sheets. */
export function TripSentence({ places, staying }: { places?: Place[]; staying?: boolean }) {
  const { trip, setTrip } = usePrefs(), [open, setOpen] = useState<Open>(null), close = () => setOpen(null);
  const place = places?.find((p) => p.slug === trip.slug) ?? places?.[0], use = uses.find((u) => u.id === trip.use)!;
  const words = (t: string) => t.split(' ').map((w, i) => <T key={`${w}${i}`} style={s.word}>{w} </T>);
  return (
    <View>
      <View style={shared.wrap}>
        {staying ? words('I’m staying') : <>{words('I’m going to')}<Word name="Where to" value={place?.name ?? ''} onPress={() => setOpen('place')} />{words('for')}</>}
        <Word name="How long" value={lengthText(trip.days)} end="," onPress={() => setOpen('days')} />{words('mostly for')}
        <Word name="What for" value={use.label} end="." onPress={() => setOpen('use')} />
      </View>
      <Sheet open={open === 'place'} title="Where to?" onClose={close}><Pick value={place?.slug} options={[...(places ?? [])].sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ value: p.slug, label: p.name, note: p.covers && `${p.covers.length} countries`, mark: <PlaceMark d={p} size={30} /> }))} onPick={(slug) => { setTrip({ slug }); close(); }} /></Sheet>
      <Sheet open={open === 'days'} title="How long?" onClose={close}><Pick value={String(trip.days)} options={daysOptions} onPick={(d) => { setTrip({ days: Number(d) }); close(); }} /></Sheet>
      <Sheet open={open === 'use'} title="What for, mostly?" onClose={close}><Pick value={trip.use} options={useOptions} onPick={(u) => { setTrip({ use: u as UseId }); close(); }} /><T as="small">Our own estimates.</T></Sheet>
    </View>
  );
}
const Word = ({ name, value, end = '', onPress }: { name: string; value: string; end?: string; onPress: () => void }) =>
  <Pressable accessibilityRole="button" accessibilityLabel={`${name}: ${value}`} accessibilityHint="Opens a list to choose from" onPress={onPress} style={({ pressed }) => [shared.row, s.press, pressed && { opacity: 0.6 }]}><View style={[shared.row, s.under]}><T style={[s.word, { color: color.emerald, flexShrink: 1 }]}>{value}</T><ChevronDown size={20} strokeWidth={3} color={color.emerald} /></View><T style={s.word}>{end} </T></Pressable>;

/** The plan for this trip, and why. Needs at least one plan. */
export function useSuggestion(slug: string, plans: Plan[] | undefined) {
  const trip = usePrefs((p) => p.trip);
  return useMemo(() => { if (!plans?.length) return null; const x = suggest(plans, trip.days, trip.use); return { plan: x.plan, title: planTitle(x.plan), why: verdict(x.plan, plans, { ...trip, slug }, x.needGb, x.short) }; }, [slug, plans, trip]);
}
const s = StyleSheet.create({
  word: { fontFamily: font.display, fontSize: 28, lineHeight: 38, letterSpacing: -0.5, color: color.pine },
  press: { minHeight: 44, maxWidth: '100%' },
  under: { borderBottomWidth: 3, borderBottomColor: color.lime, flexShrink: 1 },
});
export { space };
