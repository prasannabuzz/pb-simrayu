import { problem } from '@simrayu/shop';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { Card } from '@/components/bits';
import { Button } from '@/components/button';
import { FormField } from '@/components/field';
import { Screen } from '@/components/screen';
import { space } from '@/theme';

export default function Forgot() {
  const { control, handleSubmit } = useForm({ defaultValues: { email: '' } }), go = handleSubmit(({ email }) => router.replace({ pathname: '/verify', params: { email: email.trim(), reset: '1' } }));
  return <Screen close title="Choose a new password" sub="Enter your email. If it has an account, we’ll send a code."><Card style={{ gap: space.l }}><FormField control={control} name="email" label="Email" autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} rule={(v) => problem('email', v)} /><Button big onPress={() => void go()}>Email me a code</Button></Card></Screen>;
}
