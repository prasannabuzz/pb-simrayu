import { problem } from '@simrayu/shop';
import { router } from 'expo-router';
import { MailCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Card, Empty, Link, Notice } from '@/components/bits';
import { Button } from '@/components/button';
import { FormField } from '@/components/field';
import { Screen } from '@/components/screen';
import { api, messageOf } from '@/lib/api';
import { color, space } from '@/theme';

/** The answer is always the same, so nobody can test which orders exist. */
export default function Track() {
  const { control, handleSubmit, formState } = useForm({ defaultValues: { number: '', email: '' } }), [sent, setSent] = useState(''), [err, setErr] = useState('');
  const send = handleSubmit(async ({ number, email }) => { setErr(''); try { await api.lookup(number.trim(), email.trim()); setSent(email.trim()); } catch (e) { setErr(messageOf(e)); } });
  if (sent) return <Screen bar="Find an order"><Empty icon={<MailCheck size={40} color={color.forest} />} title="Check your email" action={<Button kind="second" onPress={() => setSent('')}>Check the details again</Button>}>{`If those details match an order, we’ve sent a link to ${sent}. It opens your order on our website.`}</Empty></Screen>;
  return (
    <Screen bar="Find an order" title="Find my order" sub="Enter your order number and email. We’ll send you a link that opens it.">
      <Card style={{ gap: space.l }}><FormField control={control} name="number" label="Order number" placeholder="SR-ABCD2345" autoCapitalize="characters" autoCorrect={false} rule={(v) => (v.trim() ? '' : 'Enter your order number')} /><FormField control={control} name="email" label="Email" autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} rule={(v) => problem('email', v)} />{err !== '' && <Notice tone="bad" title={err} />}<Button big busy={formState.isSubmitting} onPress={() => void send()}>Email me a link</Button></Card>
      <Link onPress={() => router.push('/sign-in')}>Have an account? Sign in</Link>
    </Screen>
  );
}
