'use client';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Card, Input, Logo, PageHead, Segmented, Textarea, cx, useStaff } from '@simrayu/kit/portal';
import { sections } from '@simrayu/kit/text';
import { PastVersions, SearchWords, Situation, State, Where, WithEntry, Workflow, useDraft } from '@/components/draft';
import type { Entry } from '@/lib/types';

export default function Editor() { return <WithEntry id={useParams<{ id: string }>().id}>{(e) => <Form entry={e} />}</WithEntry>; }
function Form({ entry }: { entry: Entry }) {
  const d = useDraft(entry), { f, up } = d, faq = entry.type === 'faq', banner = entry.type === 'banner', edit = useStaff().can('content.edit');
  const [size, setSize] = useState<'phone' | 'wide'>('phone'), [err, setErr] = useState<{ title?: string; body?: string }>({});
  // Said while typing, because the Publish button opens a question at once.
  const picture = /^(https:\/\/[^\s"'<>]+)?$/.test(f.picture.trim()) ? undefined : 'Use an address that starts with https://', link = /^(\/(?!\/)[a-z0-9/-]*)?$/.test(f.link.trim()) ? undefined : 'Use a page of the website, such as /destinations/japan';
  const check = (sharing: boolean) => { const e = { ...(!f.title.trim() && { title: faq ? 'Write the question' : 'Add a title' }), ...(sharing && !banner && !f.body.trim() && { body: 'Write something before sharing it' }) }; setErr(e); return !Object.keys(e).length; };
  return <><PageHead title={f.title || 'Untitled'} actions={<State d={d} />}><Where d={d} /></PageHead><Situation d={d} />
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"><div className="space-y-5">
      <fieldset disabled={!edit} className="min-w-0 space-y-5"><Card className="space-y-4 p-5 sm:p-7"><Input label={faq ? 'Question' : 'Title'} maxLength={200} value={f.title} error={err.title} onChange={(e) => up({ title: e.target.value })} />
        {!faq && <Textarea label="Summary" rows={2} maxLength={500} value={f.summary} onChange={(e) => up({ summary: e.target.value })} />}
        {banner && <><Input label="Picture" hint="The address of a wide picture we may use. Leave it empty for a banner with words only." maxLength={500} value={f.picture} error={picture} onChange={(e) => up({ picture: e.target.value })} /><Input label="Opens" hint="A page of the website, such as /destinations/japan. The app opens the same page inside itself." maxLength={200} value={f.link} error={link} onChange={(e) => up({ link: e.target.value })} /></>}
        {!banner && <Textarea label={faq ? 'Answer' : 'Text'} rows={faq ? 5 : 14} hint={faq ? undefined : 'Leave an empty line between paragraphs. Start a line with ## to make it a heading.'} value={f.body} error={err.body} onChange={(e) => up({ body: e.target.value })} />}
        {entry.slug === 'install' && <p className="text-sm text-muted">The numbered steps for iPhone and Android are part of the website. This text is the “If something goes wrong” list below them.</p>}</Card>
        {!faq && !banner && <SearchWords d={d} />}</fieldset>
      <Workflow d={d} check={check} wrong={!!picture || !!link} /><PastVersions d={d} /></div>
      <div><div className="xl:sticky xl:top-26"><div className="mb-3 flex items-center justify-between"><h2 className="text-2xl">Preview</h2><Segmented label="Preview size" value={size} onChange={setSize} options={[{ value: 'phone', label: 'Phone' }, { value: 'wide', label: 'Wide' }]} /></div><div className="rounded-card bg-white p-4 shadow-soft"><article className={cx('mx-auto min-h-80 rounded-[14px] bg-mist p-6 [overflow-wrap:anywhere]', size === 'phone' && 'max-w-[320px]')}><Logo width={120} /><h3 className="mt-6 text-3xl leading-[1.08]">{f.title || 'Title'}</h3>{banner && /^https:\/\//.test(f.picture) && <img src={f.picture} alt="" className="mt-4 aspect-[2/1] w-full rounded-[10px] object-cover" />}{f.summary && <p className="mt-3 text-lg text-muted">{f.summary}</p>}<div className="mt-5 space-y-5">{sections(f.body).map((s, i) => <div key={i} className="space-y-3">{s.heading && <h4 className="font-display text-xl font-bold text-pine">{s.heading}</h4>}{s.text.map((p, j) => <p key={j}>{p}</p>)}</div>)}</div></article></div></div></div></div></>;
}
