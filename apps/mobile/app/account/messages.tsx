import { useState } from 'react';
import { Card, Notice } from '@/components/bits';
import { Screen } from '@/components/screen';
import { SwitchRow } from '@/components/switch-row';
import { SignInFirst } from '@/features/account/parts';
import { useCustomer } from '@/features/account/queries';
import { api, messageOf } from '@/lib/api';

/** Offers are saved with the account, the same as on the website. Messages on the phone come in M6. */
export default function Messages() {
  const me = useCustomer(), [next, setNext] = useState<boolean | null>(null), [err, setErr] = useState('');
  if (!me) return <Screen bar="Emails"><SignInFirst title="Sign in first" /></Screen>;
  const set = async (marketing: boolean) => { setNext(marketing); setErr(''); try { await api.saveCustomer({ marketing }); } catch (e) { setErr(messageOf(e)); } setNext(null); };
  return <Screen bar="Emails" title="What should we email you?"><Card><SwitchRow label="Offers and travel tips" note="Off unless you want them" on={next ?? me.marketing} set={(on) => void set(on)} /></Card>{err !== '' && <Notice tone="bad" title={err} />}<Notice title="We always email your eSIM and receipts">Emails about your own orders can’t be switched off.</Notice></Screen>;
}
