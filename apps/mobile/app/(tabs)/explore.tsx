import { popularOf, searchPlaces, wideOf, type Place } from '@simrayu/shop';
import { Search, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Choices, Empty, Failed, Shape } from '@/components/bits';
import { Button, IconButton } from '@/components/button';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { PlaceRow, openPlace } from '@/features/shop/parts';
import { usePlaces } from '@/features/shop/queries';
import { track } from '@/lib/analytics';
import { color, corner, shared, space, type } from '@/theme';

const kinds = [{ value: 'popular', label: 'Popular' }, { value: 'country', label: 'One country' }, { value: 'several', label: 'Several countries' }] as const;
type Kind = (typeof kinds)[number]['value'];
const listOf: Record<Kind, (all: Place[]) => Place[]> = { popular: popularOf, several: wideOf, country: (all) => all.filter((d) => d.kind === 'country').sort((a, b) => a.name.localeCompare(b.name)) };
export default function Explore() {
  const places = usePlaces(), [q, setQ] = useState(''), [kind, setKind] = useState<Kind>('popular'), typed = q.trim(), all = places.data ?? [], list = typed ? searchPlaces(all, q) : listOf[kind](all);
  const found = list.length;
  useEffect(() => { if (!typed) return; const t = setTimeout(() => track({ name: 'search', found }), 1000); return () => clearTimeout(t); }, [typed, found]);
  return (
    <Screen tab title="Where to?" refresh={{ busy: places.isRefetching && !places.isPending, go: () => void places.refetch() }}>
      <View style={[shared.row, s.search]}><Search size={22} color={color.pine} /><TextInput cursorColor={color.forest} accessibilityLabel="Search for a place" placeholder="Search for a place" placeholderTextColor={color.quiet} value={q} onChangeText={setQ} autoCorrect={false} returnKeyType="search" style={s.input} />{q !== '' && <IconButton name="Clear" onPress={() => setQ('')}><X size={20} color={color.pine} /></IconButton>}</View>
      {!typed && <Choices label="Kind of eSIM" value={kind} options={[...kinds]} onChange={setKind} />}
      {places.isError && !places.data ? <Failed what="We couldn’t load the places" retry={() => void places.refetch()} /> : !places.data ? <Shape count={6} /> :
        <View style={{ gap: space.m }}><T as="small" accessibilityLiveRegion="polite">{found} {found === 1 ? 'place' : 'places'}</T>{list.map((d) => <PlaceRow key={d.slug} d={d} />)}
          {!found && <Empty title={`No place called “${typed}”`} action={<Button kind="second" onPress={() => openPlace('global')}>See the global plans</Button>}>A plan for several countries may still cover it.</Empty>}</View>}
    </Screen>
  );
}
const s = StyleSheet.create({ search: { backgroundColor: color.white, borderRadius: corner.round, borderWidth: 1.5, borderColor: color.edge, minHeight: 54, paddingLeft: space.l, gap: space.m }, input: { flex: 1, minHeight: 50, fontFamily: type.body.fontFamily, fontSize: type.body.fontSize, color: color.text } });
