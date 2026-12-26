import { router } from 'expo-router';
import Constants from 'expo-constants';
import { CircleHelp, Coins, FileText, Gift, LogOut, Mail, Search, ShieldCheck, Smartphone, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Card, Menu, Section } from '@/components/bits';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Pick, Sheet } from '@/components/sheet';
import { T } from '@/components/text';
import { SignInFirst } from '@/features/account/parts';
import { useCustomer } from '@/features/account/queries';
import { api } from '@/lib/api';
import { usePrefs } from '@/lib/prefs';
import { color, space } from '@/theme';

const policies = [['terms', 'Terms'], ['privacy', 'Privacy'], ['refunds', 'Refunds'], ['payments', 'Payments'], ['usage', 'Using your eSIM']] as const;
const icon = { size: 22, color: color.forest };
export default function Profile() {
  const me = useCustomer(), currency = usePrefs((p) => p.currency), setCurrency = usePrefs((p) => p.setCurrency), [open, setOpen] = useState<'money' | 'out' | null>(null), close = () => setOpen(null);
  return (
    <Screen tab title="Profile">
      {me ? <Card tone="pine" style={{ gap: space.xs }}><T as="title" color={color.white}>{me.name}</T><T color={color.mint}>{me.email}</T></Card> : <SignInFirst title="Sign in or create an account">Keep your eSIMs and orders together. You can also buy without one.</SignInFirst>}
      {me && <Menu items={[{ icon: <UserRound {...icon} />, label: 'Your details', go: () => router.push('/account') }, { icon: <ShieldCheck {...icon} />, label: 'Security', go: () => router.push('/account/security') }, { icon: <Gift {...icon} />, label: 'Invite friends', go: () => router.push('/account/invite') }]} />}
      <Section title="Settings"><Menu items={[{ icon: <Coins {...icon} />, label: 'Show prices in', note: currency, go: () => setOpen('money') }, ...(me ? [{ icon: <Mail {...icon} />, label: 'Emails', go: () => router.push('/account/messages') }] : [])]} /></Section>
      <Section title="Help"><Menu items={[{ icon: <CircleHelp {...icon} />, label: 'Help centre', go: () => router.push('/support') }, { icon: <Smartphone {...icon} />, label: 'Check a phone', go: () => router.push('/devices') }, { icon: <Search {...icon} />, label: 'Find an order', go: () => router.push('/track') }]} /></Section>
      <Section title="Policies"><Menu items={policies.map(([slug, label]) => ({ icon: <FileText {...icon} />, label, go: () => router.push({ pathname: '/policies/[slug]', params: { slug } }) }))} /></Section>
      {me && <Button kind="second" icon={<LogOut size={20} color={color.pine} />} onPress={() => setOpen('out')}>Sign out</Button>}
      <T as="small" center>Version {Constants.expoConfig?.version}</T>
      <Sheet open={open === 'money'} title="Show prices in" onClose={close}><Pick value={currency} options={[{ value: 'NPR', label: 'NPR, Nepali rupees' }, { value: 'USD', label: 'USD, US dollars', note: 'You still pay in rupees' }]} onPick={(c) => { setCurrency(c); close(); if (me) void api.saveCustomer({ currency: c }).catch(() => {}); /* the choice still holds on this phone */ }} /></Sheet>
      <Sheet open={open === 'out'} title="Sign out?" onClose={close}><T>Your orders and eSIMs leave this phone’s app. eSIMs that are already installed keep working.</T><View style={{ gap: space.s }}><Button big onPress={() => { close(); void api.signOut(); }}>Sign out</Button><Button kind="quiet" onPress={close}>Stay signed in</Button></View></Sheet>
    </Screen>
  );
}
