'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ApiError, Button, Card, Input, PageHead, api, messageOf } from '@simrayu/kit/portal';
import type { Entry } from '@/lib/types';
const slugOf = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80).replace(/-$/, '');
export default function New() {
  const router = useRouter(), faq = useSearchParams().get('type') === 'faq', banner = useSearchParams().get('type') === 'banner', [title, setTitle] = useState(''), [typed, setTyped] = useState<string | null>(null), [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), slug = typed ?? slugOf(title);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!title.trim()) bad.title = faq ? 'Write the question' : 'Add a title';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) bad.slug = 'Use small letters, numbers and hyphens';
    setErr(bad); if (Object.keys(bad).length) return;
    setBusy(true);
    try { router.replace(`/content/${(await api<Entry>('/cms/entries', { type: faq ? 'faq' : banner ? 'banner' : 'blog', slug, title })).id}`); }
    catch (x) { setErr(x instanceof ApiError && x.code === 'slug_taken' ? { slug: x.message } : { form: messageOf(x) }); setBusy(false); }
  };
  return <><PageHead title={faq ? 'New question' : banner ? 'New app banner' : 'New blog post'}>It starts as a draft. Nobody sees it until you publish it.</PageHead><Card className="max-w-2xl p-5 sm:p-7"><form noValidate className="space-y-4" onSubmit={submit}><Input label={faq ? 'Question' : 'Title'} maxLength={200} value={title} error={err.title} onChange={(e) => setTitle(e.target.value)} /><Input label={faq || banner ? 'Short name' : 'Web address'} hint={faq || banner ? 'Only staff see this. It can’t be changed later.' : `The post opens at /blog/${slug || '…'}. It can’t be changed later, so old links keep working.`} maxLength={100} value={slug} error={err.slug} onChange={(e) => setTyped(e.target.value)} />{err.form && <p role="alert" className="font-semibold text-danger">{err.form}</p>}<Button type="submit" disabled={busy}>Create the draft</Button></form></Card></>;
}
