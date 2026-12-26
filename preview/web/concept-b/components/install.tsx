'use client';
import { useState } from 'react';
import { Card, Segmented } from '@/components/kit';
const guide = {
  iphone: ['Connect to Wi-Fi.', 'Open Settings, then Mobile Service, then Add eSIM.', 'Choose Use QR Code and scan the code.', 'Name the line, for example “Travel”.', 'When you land, choose it for Mobile Data and switch on Data Roaming for that line only.'],
  android: ['Connect to Wi-Fi.', 'Open Settings, then Connections or Network, then SIMs.', 'Choose Add eSIM and scan the code. Menu names vary by maker.', 'Name the line, for example “Travel”.', 'When you land, choose it for mobile data and switch on roaming for that line only.'],
};
export function InstallSteps({ title = 'Install it' }: { title?: string }) {
  const [os, set] = useState<keyof typeof guide>('iphone');
  return <Card as="section" className="p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">{title}</h2><Segmented label="Phone type" value={os} onChange={set} options={[{ value: 'iphone', label: 'iPhone' }, { value: 'android', label: 'Android' }]} /></div><ol className="mt-5 space-y-3">{guide[os].map((s, i) => <li key={s} className="flex gap-4"><span className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-mint font-display font-bold text-pine">{i + 1}</span><span className="pt-1">{s}</span></li>)}</ol><p className="mt-5 border-t border-mint pt-4 text-sm text-muted">Keep roaming off on your Nepali SIM. Don’t delete the eSIM until your trip is over.</p></Card>;
}
