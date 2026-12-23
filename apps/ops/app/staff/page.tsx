'use client';
import { Badge, DataTable, Notice, PageHead } from '@simrayu/kit/portal';
import { permissionAreas, rolePermissions, roles } from '@simrayu/mock-data';
export default function Staff() {
  return <><PageHead title="Staff and roles">Each person sees only what their job needs.</PageHead><DataTable label="Staff" rows={[...roles]} rowKey={(r) => r} columns={[{ key: 'n', header: 'Person', cell: (r) => `Demo ${r}`, value: (r) => r }, { key: 'r', header: 'Role', cell: (r) => r, value: (r) => r }, { key: 't', header: 'Two-step sign-in', cell: () => <Badge tone="good">On (sample)</Badge> }]} />
    <h2 className="mt-12 mb-4 text-2xl">What each role can do</h2><DataTable label="Role permissions" rows={[...roles]} rowKey={(r) => r} columns={[{ key: 'r', header: 'Role', cell: (r) => <strong className="font-semibold">{r}</strong> }, ...permissionAreas.map((a, i) => ({ key: a, header: a, cell: (r: (typeof roles)[number]) => rolePermissions[r][i] }))]} /><Notice className="mt-4">This prototype shows the rules but doesn’t enforce them. In Phase 3 the server checks every action.</Notice></>;
}
