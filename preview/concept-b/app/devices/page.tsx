import type { Metadata } from 'next';
import { ButtonLink, Notice } from '@/components/kit';
import { Page, Title } from '@/components/chrome';
import { DeviceCheck } from '@/components/shop';
export const metadata: Metadata = { title: 'Phone check' };
export default function Devices() {
  return <Page><Title sub="Two things matter: the phone supports eSIM, and no carrier has locked it.">Check your phone</Title><div className="max-w-2xl"><DeviceCheck /></div><Notice className="mt-8" title="This is a short sample list">The live site will use the supplier’s full list. A missing phone does not mean it won’t work.</Notice>
    <div className="mt-12 grid gap-8 md:grid-cols-2"><section><h2 className="text-2xl">Check for eSIM yourself</h2><p className="mt-2 text-muted">Dial *#06#. If the screen shows an EID number, your phone has eSIM.</p></section><section><h2 className="text-2xl">Check for a carrier lock</h2><p className="mt-2 text-muted">On iPhone, open Settings, General, About and look for “No SIM restrictions”. On Android, try a friend’s SIM from another network. If it connects, you’re fine.</p></section></div><ButtonLink href="/destinations" className="mt-10">Find a plan</ButtonLink></Page>;
}
