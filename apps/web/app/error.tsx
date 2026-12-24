'use client';
import { Page } from '@/components/chrome';
import { Button, ButtonLink, Empty } from '@/components/kit';
/** Shown when the API cannot be reached. Policies and help pages do not need it, so they keep working. */
export default function Failed({ retry }: { error: unknown; retry: () => void }) {
  return <Page narrow><Empty page title="We can’t load this page right now" action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => retry()}>Try again</Button><ButtonLink href="/help" variant="secondary">Get help</ButtonLink></div>}>The problem is on our side. If you have already paid, your order is safe.</Empty></Page>;
}
