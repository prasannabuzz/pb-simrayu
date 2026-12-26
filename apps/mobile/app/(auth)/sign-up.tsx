import { problem } from '@simrayu/shop';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Card } from '@/components/bits';
import { Button } from '@/components/button';
import { FormField, Tick } from '@/components/field';
import { Screen } from '@/components/screen';
import { MIN, NoRealPassword, newPassword } from '@/features/account/forms';
import { space } from '@/theme';

export default function SignUp() {
  const { control, handleSubmit, reset } = useForm({ defaultValues: { name: '', email: '', password: '' } }), [offers, setOffers] = useState(false);
  const go = handleSubmit(({ email }) => { reset(); router.replace({ pathname: '/verify', params: { email: email.trim() } }); });
  return (
    <Screen close title="Create an account" sub="Keep your eSIMs and orders together, on any phone.">
      <NoRealPassword />
      <Card style={{ gap: space.l }}><FormField control={control} name="name" label="Name" autoComplete="name" rule={(v) => problem('name', v)} /><FormField control={control} name="email" label="Email" autoComplete="email" textContentType="username" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} rule={(v) => problem('email', v)} /><FormField control={control} name="password" label="Password" hint={`At least ${MIN} characters`} secureTextEntry autoComplete="new-password" textContentType="newPassword" autoCapitalize="none" rule={newPassword} /><Tick label="Email me offers and travel tips" checked={offers} onChange={setOffers} /><Button big onPress={() => void go()}>Continue</Button></Card>
      <Button kind="second" onPress={() => router.replace('/sign-in')}>I have an account</Button>
    </Screen>
  );
}
