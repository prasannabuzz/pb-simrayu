import { problem } from '@simrayu/shop';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Card, Empty, Notice } from '@/components/bits';
import { Button } from '@/components/button';
import { FormField, Select } from '@/components/field';
import { Screen, goBack } from '@/components/screen';
import { useCustomer } from '@/features/account/queries';
import { api, messageOf } from '@/lib/api';
import { done } from '@/lib/phone';
import { space } from '@/theme';

const topics = ['My eSIM isn’t working', 'A payment', 'A refund or cancellation', 'Choosing a plan', 'Something else'].map((x) => ({ value: x, label: x }));
export default function Contact() {
  const { order = '' } = useLocalSearchParams<{ order?: string }>(), me = useCustomer(), { control, handleSubmit, formState } = useForm({ defaultValues: { email: me?.email ?? '', order, message: '' } }), [topic, setTopic] = useState(topics[0]!.value), [sent, setSent] = useState<{ number: string; email: string } | null>(null), [err, setErr] = useState('');
  const send = handleSubmit(async (f) => { setErr(''); try { const r = await api.contact({ topic, email: f.email.trim(), orderNumber: f.order.trim(), message: f.message.trim() }); done(); setSent({ number: r.number, email: f.email.trim() }); } catch (e) { setErr(messageOf(e)); } });
  if (sent) return <Screen bar="Contact us"><Empty title="We have your message" action={<Button onPress={goBack}>Done</Button>}>{`Your reference is ${sent.number}. A person will read it and answer to ${sent.email}.`}</Empty></Screen>;
  return (
    <Screen bar="Contact us" title="Tell us what’s happening" foot={<Button big busy={formState.isSubmitting} onPress={() => void send()}>Send message</Button>}>
      <Card style={{ gap: space.l }}><Select label="What’s it about?" value={topic} options={topics} onChange={setTopic} /><FormField control={control} name="email" label="Email" autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} rule={(v) => problem('email', v)} /><FormField control={control} name="order" label="Order number (if you have one)" autoCapitalize="characters" autoCorrect={false} maxLength={40} /><FormField control={control} name="message" label="What happened?" hint="Never send us an activation code or a password." multiline maxLength={4000} rule={(v) => (v.trim().length < 10 ? 'Add a little more detail' : '')} /></Card>
      {err !== '' && <Notice tone="bad" title={err}>Your message is still here. Try again when you’re connected.</Notice>}
      <Notice title="Already travelling?">Use hotel or café Wi-Fi to reach us, and include your order number.</Notice>
    </Screen>
  );
}
