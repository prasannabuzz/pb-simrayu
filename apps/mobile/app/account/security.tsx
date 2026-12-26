import { router } from 'expo-router';
import { useState } from 'react';
import { KeyRound } from 'lucide-react-native';
import { View } from 'react-native';
import { Empty, Menu, Notice, Section } from '@/components/bits';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { T } from '@/components/text';
import { SignInFirst } from '@/features/account/parts';
import { useCustomer } from '@/features/account/queries';
import { ApiError, api, messageOf } from '@/lib/api';
import { color, space } from '@/theme';

export default function Security() {
  const me = useCustomer(), [open, setOpen] = useState(false), [password, setPassword] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [gone, setGone] = useState(false), close = () => { setOpen(false); setPassword(''); setErr(''); };
  const remove = async () => {
    if (!password) { setErr('Enter your password'); return; }
    setBusy(true); setErr('');
    try { await api.deleteAccount(password); setGone(true); close(); } catch (e) { setErr(e instanceof ApiError ? (e.fields.password ?? e.message) : messageOf(e)); }
    setBusy(false);
  };
  if (gone) return <Screen bar="Security"><Empty title="Your account is deleted" action={<Button big onPress={() => { if (router.canDismiss()) router.dismissAll(); router.replace('/'); }}>Go to Home</Button>}>We’ve sent one last email to confirm it. You can still buy an eSIM without an account.</Empty></Screen>;
  if (!me) return <Screen bar="Security"><SignInFirst title="Sign in first" /></Screen>;
  return (
    <Screen bar="Security" title="Security">
      <Menu items={[{ icon: <KeyRound size={22} color={color.forest} />, label: 'Change your password', go: () => router.push('/account/password') }]} />
      <Section title="Delete your account"><T>This removes your name, email and phone number. We keep only what tax records need: order numbers, plans, dates and amounts. eSIMs on your phone keep working, but you can’t see them here any more.</T><Button kind="danger" onPress={() => setOpen(true)}>Delete my account</Button></Section>
      <Sheet open={open} title="Delete your account?" onClose={close}><Notice tone="bad" title="This can’t be undone">Codes for eSIMs you haven’t installed yet will be lost.</Notice><Field label="Your password" secureTextEntry autoComplete="current-password" textContentType="password" autoCapitalize="none" value={password} error={err} onChangeText={setPassword} /><View style={{ gap: space.s }}><Button big kind="danger" busy={busy} onPress={() => void remove()}>Delete my account</Button><Button kind="quiet" onPress={close}>Keep my account</Button></View></Sheet>
    </Screen>
  );
}
