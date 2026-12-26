import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Card, Notice } from '@/components/bits';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { T } from '@/components/text';
import { api, messageOf } from '@/lib/api';
import { space } from '@/theme';

/** A guest's order opens fully for a day. After that we email a code, because the phone may have changed hands. */
export function Unlock({ order, why }: { order: string; why: string }) {
  const cache = useQueryClient(), [sent, setSent] = useState(false), [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const run = async (job: () => Promise<unknown>) => { setBusy(true); setErr(''); try { await job(); } catch (e) { setErr(messageOf(e)); } setBusy(false); };
  const send = () => run(async () => { await api.sendOrderCode(order); setCode(''); setSent(true); });
  const open = () => (/^\d{6}$/.test(code.trim()) ? run(async () => { await api.openWithCode(order, code.trim()); await Promise.all([['order', order], ['orders'], ['esims']].map((queryKey) => cache.invalidateQueries({ queryKey }))); }) : setErr('Enter the 6 digits from the email'));
  return (
    <Card style={{ gap: space.l }}>
      <T as="heading">Check that it’s you</T><T>{`${why} We’ll send a 6-digit code to the email you ordered with.`}</T>
      {sent && <Field label="6-digit code" keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} hint="It works for 10 minutes." value={code} onChangeText={setCode} />}
      {err !== '' && <Notice tone="bad" title={err} />}
      {sent ? <><Button big busy={busy} onPress={() => void open()}>Continue</Button><Button kind="quiet" disabled={busy} onPress={() => void send()}>Send another code</Button></> : <Button big busy={busy} onPress={() => void send()}>Email me a code</Button>}
    </Card>
  );
}
