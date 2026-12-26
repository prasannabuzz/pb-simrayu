import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Card, Empty, Link, Notice } from '@/components/bits';
import { Button } from '@/components/button';
import { FormField } from '@/components/field';
import { Screen, goBack } from '@/components/screen';
import { MIN, newPassword } from '@/features/account/forms';
import { SignInFirst } from '@/features/account/parts';
import { useCustomer } from '@/features/account/queries';
import { ApiError, api, messageOf } from '@/lib/api';
import { space } from '@/theme';

export default function Password() {
  const me = useCustomer(), { control, handleSubmit, formState, reset, setError } = useForm({ defaultValues: { current: '', password: '' } }), [saved, setSaved] = useState(false), [err, setErr] = useState('');
  const go = handleSubmit(async (f) => { setErr(''); try { await api.changePassword(f.current, f.password); reset(); setSaved(true); } catch (e) { if (e instanceof ApiError && e.fields.current) setError('current', { message: e.fields.current }); else setErr(messageOf(e)); } });
  if (!me) return <Screen bar="Password"><SignInFirst title="Sign in first" /></Screen>;
  if (saved) return <Screen bar="Password"><Empty title="Password changed" action={<Button big onPress={goBack}>Done</Button>}>For your safety, your other phones and browsers are signed out.</Empty></Screen>;
  return <Screen bar="Password" title="Change your password"><Card style={{ gap: space.l }}><FormField control={control} name="current" label="Current password" secureTextEntry autoComplete="current-password" textContentType="password" autoCapitalize="none" rule={(v) => (v ? '' : 'Enter your current password')} /><FormField control={control} name="password" label="New password" hint={`At least ${MIN} characters`} secureTextEntry autoComplete="new-password" textContentType="newPassword" autoCapitalize="none" rule={newPassword} />{err !== '' && <Notice tone="bad" title={err} />}<Button big busy={formState.isSubmitting} onPress={() => void go()}>Save</Button><Link onPress={() => router.push({ pathname: '/forgot', params: { email: me.email } })}>Forgot your current password?</Link></Card></Screen>;
}
