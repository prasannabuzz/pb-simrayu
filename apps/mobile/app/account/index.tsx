import { problem } from '@simrayu/shop';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Card, Notice } from '@/components/bits';
import { Button } from '@/components/button';
import { Field, FormField } from '@/components/field';
import { Screen } from '@/components/screen';
import { SignInFirst } from '@/features/account/parts';
import { useCustomer } from '@/features/account/queries';
import { api, messageOf } from '@/lib/api';
import { done } from '@/lib/phone';
import { space } from '@/theme';

export default function Details() {
  const me = useCustomer(), { control, handleSubmit, formState } = useForm({ defaultValues: { name: me?.name ?? '', phone: me?.phone ?? '' } }), [says, setSays] = useState<{ ok: boolean; text: string } | null>(null);
  if (!me) return <Screen bar="Your details"><SignInFirst title="Sign in first" /></Screen>;
  const save = handleSubmit(async (f) => { setSays(null); try { await api.saveCustomer({ name: f.name.trim(), phone: f.phone.trim() || null }); done(); setSays({ ok: true, text: 'Saved' }); } catch (e) { setSays({ ok: false, text: messageOf(e) }); } });
  return <Screen bar="Your details" title="Your details" foot={<Button big busy={formState.isSubmitting} onPress={() => void save()}>Save</Button>}><Card style={{ gap: space.l }}><FormField control={control} name="name" label="Name" autoComplete="name" rule={(v) => problem('name', v)} /><Field label="Email" value={me.email} readOnly hint="To change this, contact us." /><FormField control={control} name="phone" label="Phone" autoComplete="tel" keyboardType="phone-pad" rule={(v) => (v.trim() ? problem('phone', v) : '')} /></Card>{says && <Notice tone={says.ok ? 'good' : 'bad'} title={says.text} />}</Screen>;
}
