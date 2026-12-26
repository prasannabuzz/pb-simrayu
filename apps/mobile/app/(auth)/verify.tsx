import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Card, Notice } from '@/components/bits';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { Screen, goBack } from '@/components/screen';
import { useSession } from '@/features/account/queries';
import { track } from '@/lib/analytics';
import { messageOf } from '@/lib/api';
import { space } from '@/theme';

/** Proves the email address. Guest orders made with the same address then join the account. */
export default function Verify() {
  const { email = 'your email', reset } = useLocalSearchParams<{ email: string; reset?: string }>(), { signIn } = useSession(), [code, setCode] = useState(''), [err, setErr] = useState(''), [again, setAgain] = useState(false), [busy, setBusy] = useState(false);
  const go = async () => {
    if (!/^\d{6}$/.test(code.trim())) { setErr('Enter the 6 digits from the email'); return; }
    if (reset) { router.replace({ pathname: '/new-password' }); return; }
    setBusy(true); try { await signIn(); track({ name: 'sign_up' }); goBack(); } catch (e) { setErr(messageOf(e)); } setBusy(false);
  };
  return <Screen close title="Check your email" sub={`We sent a 6-digit code to ${email}. It works for 10 minutes.`}><Notice tone="warn" title="Sample: no email is sent">Any six digits work.</Notice><Card style={{ gap: space.l }}><Field label="6-digit code" keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} value={code} error={err} onChangeText={setCode} /><Button big busy={busy} onPress={() => void go()}>Continue</Button><Button kind="quiet" disabled={again} onPress={() => setAgain(true)}>{again ? 'Another code is on its way' : 'Send another code'}</Button></Card></Screen>;
}
