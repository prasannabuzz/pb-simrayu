'use client';
import { useState } from 'react';
import { Card, ConfirmButton, PageHead, Select, useToast } from '@simrayu/ui';
import { useCms } from '@/lib/store';
export default function Revisions() {
  const { entries, revisions, save } = useCms(); const [id, setId] = useState(entries[0].id); const toast = useToast(); const now = entries.find((e) => e.id === id)!; const list = revisions.filter((r) => r.entry === id);
  return <><PageHead title="Past versions">Every save is kept. Restoring one adds a new version, so nothing is lost.</PageHead><Select label="Content" className="mb-5 max-w-md" value={id} onChange={(e) => setId(e.target.value)}>{entries.map((e) => <option key={e.id} value={e.id}>{e.title || 'Untitled'}</option>)}</Select><ol className="space-y-3">{list.map((r, i) => <li key={r.id}><Card className="flex flex-wrap items-start gap-5 p-5"><div className="min-w-56 flex-1"><p className="font-semibold">{r.note}{i === 0 && ' (current)'}</p><p className="text-sm text-muted">{r.at}, {r.who}</p><p className="mt-2 font-display text-lg text-pine">{r.snapshot.title}</p><p className="text-muted">{r.snapshot.summary}</p></div>{i > 0 && <ConfirmButton size="sm" variant="secondary" label="Restore" title="Restore this version?" confirm="Restore as draft" onConfirm={() => { save({ ...now, ...r.snapshot, status: 'Draft' }, `Restored version from ${r.at}`); toast('Restored as a draft'); }}>The text goes back to this version, as a draft.</ConfirmButton>}</Card></li>)}</ol></>;
}
