import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Card, Empty } from '@/components/bits';
import { Button } from '@/components/button';
import { FormField } from '@/components/field';
import { Screen } from '@/components/screen';
import { MIN, NoRealPassword, newPassword } from '@/features/account/forms';
import { space } from '@/theme';

export default function NewPassword() {
  const { control, handleSubmit, reset } = useForm({ defaultValues: { password: '' } }), [saved, setSaved] = useState(false), go = handleSubmit(() => { reset(); setSaved(true); });
  if (saved) return <Screen close><Empty title="Password changed" action={<Button big onPress={() => router.replace('/sign-in')}>Sign in</Button>}>For your safety, other phones are signed out.</Empty></Screen>;
  return <Screen close title="New password"><NoRealPassword /><Card style={{ gap: space.l }}><FormField control={control} name="password" label="New password" hint={`At least ${MIN} characters`} secureTextEntry autoComplete="new-password" textContentType="newPassword" autoCapitalize="none" rule={newPassword} /><Button big onPress={() => void go()}>Save</Button></Card></Screen>;
}
