import { useState } from 'react';
import { Card, Notice } from '@/components/bits';
import { SwitchRow } from '@/components/switch-row';
import { Screen } from '@/components/screen';

/** What a customer wants to hear about. Saved with the account from M6. */
export default function Messages() {
  const [on, set] = useState({ orders: true, data: true, offers: false });
  return <Screen bar="Messages" title="What should we tell you?"><Card><SwitchRow label="Orders and eSIMs" note="When an eSIM is ready, or a payment needs attention" on={on.orders} set={(orders) => set({ ...on, orders })} /><SwitchRow label="Data left" note="When you are running low, or your days are ending" on={on.data} set={(data) => set({ ...on, data })} /><SwitchRow label="Offers and travel tips" note="Off unless you want them" on={on.offers} set={(offers) => set({ ...on, offers })} /></Card><Notice title="We always email your eSIM and receipts">Messages never include a QR code or an activation code.</Notice></Screen>;
}
