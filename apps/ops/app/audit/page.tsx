'use client';
import { DataTable, PageHead } from '@simrayu/kit/portal';
import { useOps } from '@/lib/store';
export default function Audit() {
  const rows = useOps().audit.map((a, i, l) => ({ ...a, n: l.length - i }));
  return <><PageHead title="Audit log">Who changed what, and why. Entries can’t be edited. Your changes in this demo appear at the top.</PageHead><DataTable label="Audit log" rows={rows} rowKey={(r) => String(r.n)} pageSize={20} exportName="audit-sample" searchLabel="Person, action or item" search={(r) => `${r.who} ${r.what} ${r.item} ${r.detail}`} columns={[{ key: 'a', header: 'When', cell: (r) => r.at, value: (r) => r.n }, { key: 'w', header: 'Who', cell: (r) => r.who, value: (r) => r.who }, { key: 'x', header: 'Action', cell: (r) => r.what, value: (r) => r.what }, { key: 'i', header: 'Item', cell: (r) => r.item, value: (r) => r.item }, { key: 'd', header: 'Detail', cell: (r) => r.detail, wide: true }]} /></>;
}
