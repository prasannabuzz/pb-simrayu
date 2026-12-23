'use client';
import { useState } from 'react';
import { Button, Card, Input, PageHead, useToast } from '@simrayu/kit/portal';
const files = [['simrayu-horizontal-color.svg', 'Main logo', 'SIMrayu'], ['simrayu-horizontal-reverse-transparent.svg', 'Logo for dark backgrounds', 'SIMrayu'], ['simrayu-icon-color.svg', 'Icon', 'SIMrayu icon'], ['simrayu-icon-reverse.svg', 'Icon for dark backgrounds', 'SIMrayu icon'], ['simrayu-app-icon-light.svg', 'App icon, light', 'SIMrayu app icon'], ['simrayu-app-icon-pine.svg', 'App icon, dark', 'SIMrayu app icon']];
export default function Media() {
  const [alts, setAlts] = useState(files.map((f) => f[2])); const toast = useToast();
  return <><PageHead title="Media" actions={<Button onClick={() => toast('Uploads arrive with the backend in Phase 3')}>Upload</Button>}>Every picture needs a description for people who use a screen reader.</PageHead><ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{files.map(([f, n], i) => <Card key={f} as="li" className="overflow-hidden"><div className={`grid h-40 place-items-center p-8 ${f.includes('reverse') ? 'bg-pine' : 'bg-mist'}`}><img src={`/brand/${f}`} alt={alts[i]} className="max-h-20 max-w-full" /></div><div className="space-y-3 p-4"><p><strong>{n}</strong><span className="block text-sm text-muted [overflow-wrap:anywhere]">{f}, official file</span></p><Input label="Description" value={alts[i]} error={alts[i].trim() ? undefined : 'Add a description'} onChange={(e) => setAlts(alts.map((a, j) => (j === i ? e.target.value : a)))} /></div></Card>)}</ul></>;
}
