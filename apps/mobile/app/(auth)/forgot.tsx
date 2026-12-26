import { problem } from '@simrayu/shop';
import { router, useLocalSearchParams } from 'expo-router';
import { MailCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Card, Empty, Notice } from '@/components/bits';
import { Button } from '@/components/button';
import { FormField } from '@/components/field';
import { Screen } from '@/components/screen';
import { api, messageOf } from '@/lib/api';
import { color, space } from '@/theme';

/** The emailed link opens a page of the website. The answer is the same for an address we don't know. */
export default function Forgot() {
  const { email: known = '' } = useLocalSearchParams<{ email?: string }>(), { control, handleSubmit, formState } = useForm({ defaultValues: { email: known } }), [sent, setSent] = useState(''), [err, setErr] = useState('');
  const go = handleSubmit(async ({ email }) => { setErr(''); try { await api.forgot(email.trim()); setSent(email.trim()); } catch (e) { setErr(messageOf(e)); } });
  if (sent) return <Screen close><Empty icon={<MailCheck size={40} color={color.forest} />} title="Check your email" action={<><Button big onPress={() => router.replace('/sign-in')}>Sign in</Button><Button kind="second" onPress={() => setSent('')}>Use a different email</Button></>}>{`If ${sent} has an account, we’ve sent a link to choose a new password. It works for an hour. Then come back here and sign in.`}</Empty></Screen>;
  return <Screen close title="Choose a new password" sub="Enter your email. If it has an account, we’ll send a link."><Card style={{ gap: space.l }}><FormField control={control} name="email" label="Email" autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} rule={(v) => problem('email', v)} />{err !== '' && <Notice tone="bad" title={err} />}<Button big busy={formState.isSubmitting} onPress={() => void go()}>Email me a link</Button></Card></Screen>;
}
