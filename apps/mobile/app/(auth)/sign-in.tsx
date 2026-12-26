import { problem } from '@simrayu/shop';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Card, Link, Notice } from '@/components/bits';
import { Button } from '@/components/button';
import { FormField } from '@/components/field';
import { Screen, goBack } from '@/components/screen';
import { api, messageOf } from '@/lib/api';
import { space } from '@/theme';

/** Afterwards the customer is back on the screen they came from. */
export default function SignIn() {
  const { control, handleSubmit, formState, reset, getValues } = useForm({ defaultValues: { email: '', password: '' } }), [err, setErr] = useState('');
  const go = handleSubmit(async ({ email, password }) => { setErr(''); try { await api.signIn(email.trim(), password); reset(); goBack(); } catch (e) { setErr(messageOf(e)); } });
  return (
    <Screen close title="Welcome back">
      <Card style={{ gap: space.l }}><FormField control={control} name="email" label="Email" autoComplete="email" textContentType="username" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} rule={(v) => problem('email', v)} /><FormField control={control} name="password" label="Password" secureTextEntry autoComplete="current-password" textContentType="password" autoCapitalize="none" rule={(v) => (v ? '' : 'Enter your password')} />{err !== '' && <Notice tone="bad" title={err} />}<Button big busy={formState.isSubmitting} onPress={() => void go()}>Sign in</Button><Link onPress={() => router.push({ pathname: '/forgot', params: { email: getValues('email').trim() } })}>Forgot your password?</Link></Card>
      <Button kind="second" onPress={() => router.replace('/sign-up')}>Create an account</Button><Link onPress={() => router.push('/track')}>Bought as a guest? Find an order</Link>
    </Screen>
  );
}
