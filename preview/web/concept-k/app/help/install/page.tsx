import type { Metadata } from 'next';
import { Page, Title } from '@/components/chrome';
import { Card } from '@/components/kit';
import { InstallSteps } from '@/components/install';
export const metadata: Metadata = { title: 'Install guide' };
const fixes = [['The code won’t scan', 'Show it on another screen, or enter the details by hand from your order page.'], ['It says “Activating” for a long time', 'Stay on Wi-Fi and wait a few minutes. Many eSIMs finish activating only when you reach the destination.'], ['There’s no internet after landing', 'Check that the eSIM is chosen for mobile data and its roaming is on. Then switch airplane mode on and off.'], ['It says the code was already used', 'Look in your SIM settings first, as it may already be installed. If it isn’t there, contact us.']];
export default function Install() { return <Page narrow><Title sub="Do this on Wi-Fi, ideally before you travel.">Install your eSIM</Title><Card><InstallSteps title="Step by step" /></Card><h2 className="mt-12 text-3xl">If something goes wrong</h2><dl className="mt-5 space-y-6">{fixes.map(([t, b]) => <div key={t}><dt className="font-display text-xl font-semibold text-charcoal">{t}</dt><dd className="mt-1 text-stone">{b}</dd></div>)}</dl></Page>; }
