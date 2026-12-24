'use client';
import Link from 'next/link';
import { PageHead, ServerTable, dayTime, words } from '@simrayu/kit/portal';
import type { AuditEntry } from '@/lib/types';
const one = (v: unknown): string => (v === null || v === undefined || v === '' ? 'nothing' : typeof v === 'object' ? (Array.isArray(v) && v.every((x) => typeof x !== 'object') ? v.join(', ') : JSON.stringify(v)) : String(v));
const HIDDEN = ['id', 'createdAt', 'updatedAt', 'esimIds'];
/** Amounts are stored in paisa or cents. */
const show = (k: string, v: unknown) => (/Minor$/.test(k) && typeof v === 'number' ? (v / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : /^[a-z]+(_[a-z]+)+$/.test(one(v)) ? one(v).replaceAll('_', ' ') : one(v));
/** "visible: true to false", for the parts that changed. */
function detail({ before, after }: AuditEntry) {
  const a = (before ?? {}) as Record<string, unknown>, b = (after ?? {}) as Record<string, unknown>;
  const text = Object.keys(b).filter((k) => !HIDDEN.includes(k) && b[k] !== undefined && one(a[k]) !== one(b[k])).map((k) => `${words(k.replace(/Minor$/, '').replace(/([A-Z])/g, ' $1').toLowerCase())}: ${k in a ? `${show(k, a[k])} to ` : ''}${show(k, b[k])}`).join('. ');
  return text.length > 240 ? `${text.slice(0, 240)}…` : text;
}
export default function Audit() {
  return <><PageHead title="Audit log">Who changed what, and why. Entries can’t be edited or deleted.</PageHead><ServerTable<AuditEntry> path="/staff/audit" label="Audit log" rowKey={(r) => r.id} exportName="audit" searchLabel="Person or action" empty="Nothing found." columns={[{ key: 'a', header: 'When', cell: (r) => dayTime(r.at), value: (r) => dayTime(r.at) }, { key: 'w', header: 'Who', cell: (r) => r.actor, value: (r) => r.actor }, { key: 'x', header: 'Action', cell: (r) => words(r.action.replace('.', ' ')), value: (r) => r.action }, { key: 'i', header: 'Item', cell: (r) => (r.entity === 'order' ? <Link href={`/orders/${r.entityId}`} className="font-semibold text-forest underline underline-offset-4">Open order</Link> : words(r.entity)), value: (r) => `${r.entity} ${r.entityId}` }, { key: 'd', header: 'Detail', cell: (r) => <span className="[overflow-wrap:anywhere]">{detail(r)}</span>, value: detail, wide: true }]} /></>;
}
