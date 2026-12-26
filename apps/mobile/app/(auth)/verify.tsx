import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Card, Empty, Notice } from '@/components/bits';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { Screen, goBack } from '@/components/screen';
import { signUp } from '@/features/account/forms';
import { track } from '@/lib/analytics';
import { api, messageOf } from '@/lib/api';
import { space } from '@/theme';

/** Proves the email address. Guest orders made with the same address then join the account. */
export default function Verify() {
  const [form] = useState(signUp.now), [code, setCode] = useState(''), [err, setErr] = useState(''), [says, setSays] = useState(''), [busy, setBusy] = useState(false);
  // The password is forgotten with the screen.
  useEffect(() => () => signUp.set(null), []);
  if (!form) return <Screen close><Empty title="Start again" action={<Button big onPress={() => router.replace('/sign-up')}>Create an account</Button>}>For your safety we don’t keep your answers when the app closes.</Empty></Screen>;
  const go = async () => {
    if (!/^\d{6}$/.test(code.trim())) { setErr('Enter the 6 digits from the email'); return; }
    setBusy(true); setErr('');
    try { await api.verify((signUp.now() ?? form).id, form.email, code.trim()); track({ name: 'sign_up' }); goBack(); } catch (e) { setErr(messageOf(e)); setBusy(false); }
  };
  const again = async () => { setBusy(true); setErr(''); setSays(''); try { const { id: _, ...f } = form; signUp.set({ ...form, id: await api.register(f) }); setCode(''); setSays('We sent another code. Only the newest one works.'); } catch (e) { setErr(messageOf(e)); } setBusy(false); };
  return <Screen close title="Check your email" sub={`We sent a 6-digit code to ${form.email}. It works for 15 minutes.`}><Card style={{ gap: space.l }}><Field label="6-digit code" keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} value={code} error={err} onChangeText={setCode} />{says !== '' && <Notice tone="good" title={says} />}<Button big busy={busy} onPress={() => void go()}>Continue</Button><Button kind="quiet" disabled={busy} onPress={() => void again()}>Send another code</Button></Card><Notice title="No email?">Look in your spam folder. If you already have an account, we’ve emailed you about that instead.</Notice></Screen>;
}
