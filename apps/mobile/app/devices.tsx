import type { Device } from '@simrayu/shop';
import { Smartphone } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Card, Failed, Section, Shape } from '@/components/bits';
import { Field, Select } from '@/components/field';
import { Screen } from '@/components/screen';
import { Pick } from '@/components/sheet';
import { T } from '@/components/text';
import { findPhone, searchPhones } from '@/features/device/check';
import { PhoneAnswer, UnknownPhone, thisPhone, useDevices } from '@/features/device/parts';
import { color, shared, space } from '@/theme';

const plain = (x: string) => ({ value: x, label: x });
const bought = [{ value: 'np', label: 'Nepal' }, { value: 'cn', label: 'China, Hong Kong or Macao' }, { value: 'other', label: 'Somewhere else' }];
export default function Devices() {
  const q = useDevices(), all = q.data ?? [], mine = findPhone(all, thisPhone), [text, setText] = useState(''), [brand, setBrand] = useState(''), [model, setModel] = useState(''), [from, setFrom] = useState('');
  const other = all.find((d) => d.model === model), found = searchPhones(all, text), take = (d: Device) => { setBrand(d.brand); setModel(d.model); setText(''); };
  return (
    <Screen bar="Phone check" title="Will it work on your phone?" sub="Check before you pay. It takes a few seconds.">
      {q.isError && !q.data ? <Failed what="We couldn’t load the list of phones" retry={() => void q.refetch()} /> : !q.data ? <Shape height={160} count={2} /> : <>
        <Section title="This phone"><Card style={{ gap: space.l }}><View style={[shared.row, { gap: space.m }]}><Smartphone size={26} color={color.forest} /><T as="heading" style={shared.fill}>{thisPhone ?? 'We couldn’t read the name of this phone'}</T></View>{mine ? <PhoneAnswer device={mine} name={thisPhone ?? undefined} bought={from} /> : <UnknownPhone />}</Card></Section>
        <Section title="Another phone"><Card style={{ gap: space.l }}>
          <Field label="Search your phone" placeholder="For example, Galaxy S24" value={text} onChangeText={setText} autoCorrect={false} />
          {found.length > 0 ? <Pick options={found.map((d) => ({ value: d.model, label: `${d.brand} ${d.model}` }))} onPick={(m) => take(found.find((d) => d.model === m)!)} /> : text.trim() !== '' && <UnknownPhone />}
          <Select label="Maker" value={brand} options={[...new Set(all.map((d) => d.brand))].map(plain)} onChange={(b) => { setBrand(b); setModel(''); }} />
          <Select label="Model" value={model} disabled={!brand} placeholder={brand ? 'Choose' : 'Choose a maker first'} options={all.filter((d) => d.brand === brand).map((d) => plain(d.model))} onChange={setModel} />
          <Select label="Where was it bought?" value={from} placeholder="Not sure" options={bought} onChange={setFrom} />
          {other && <PhoneAnswer device={other} bought={from} />}
        </Card></Section></>}
    </Screen>
  );
}
