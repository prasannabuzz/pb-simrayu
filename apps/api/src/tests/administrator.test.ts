import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { createFirstAdministrator } from '../identity/first-administrator.ts';
import { DEFAULT_ROLES, PERMISSIONS } from '../identity/permissions.ts';
import { testKit } from './kit.ts';

const kit = testKit(10);
const person = (email: string) => ({ email, name: 'First Person', password: 'a-long-password' });
/** A new system: nobody can sign in and no roles exist. */
const empty = async () => { await kit.db.staffUser.deleteMany(); await kit.db.role.deleteMany(); };

/** Runs the command as someone would on a server, with the password piped in. */
function command(args: string[], password = 'a-long-password', env: Record<string, string> = {}) {
  return new Promise<{ code: number | null; out: string }>((resolve) => {
    const c = spawn(process.execPath, [fileURLToPath(new URL('../admin.js', import.meta.url)), ...args], { env: { ...process.env, DATABASE_URL: kit.database, ...env } });
    let out = '';
    for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { out += d; });
    c.on('close', (code) => resolve({ code, out }));
    c.stdin.on('error', () => {}); // It may stop before reading.
    c.stdin.end(`${password}\n`);
  });
}

test('refused while someone can already manage staff', async () => {
  const before = await kit.db.staffUser.count();
  await assert.rejects(createFirstAdministrator(kit.db, person('second@example.com')), { code: 'has_administrator' });
  assert.equal(await kit.db.staffUser.count(), before);
});
test('works again when every administrator is switched off, and keeps roles that staff edited', async () => {
  await kit.db.role.update({ where: { name: 'Customer Support' }, data: { permissions: ['orders.view'] } });
  await kit.db.staffUser.updateMany({ data: { active: false } });
  await assert.rejects(createFirstAdministrator(kit.db, person('admin@example.com')), { code: 'email_taken' });
  await createFirstAdministrator(kit.db, person('rescue@example.com'));
  assert.deepEqual((await kit.db.role.findUniqueOrThrow({ where: { name: 'Customer Support' } })).permissions, ['orders.view']);
});
test('a new system: two runs at once make one administrator, all roles and a record', async () => {
  await empty();
  const runs = await Promise.allSettled(['one@example.com', 'two@example.com'].map((e) => createFirstAdministrator(kit.db, person(e))));
  assert.deepEqual(runs.map((r) => r.status).sort(), ['fulfilled', 'rejected']);
  const [admin, ...others] = await kit.db.staffUser.findMany({ include: { roles: true } });
  assert.equal(others.length, 0);
  assert.deepEqual(admin!.roles.map((r) => [r.name, r.permissions.length]), [['Super Administrator', PERMISSIONS.length]]);
  assert.equal(await kit.db.role.count(), Object.keys(DEFAULT_ROLES).length);
  const log = await kit.db.auditLog.findMany({ where: { entityId: admin!.id } });
  assert.deepEqual(log.map((l) => [l.actor, l.action, l.entityId]), [['System', 'staff.first_administrator', admin!.id]]);
  assert.ok(!/password|argon/i.test(JSON.stringify(log)), 'no password in the audit log');
});
test('the command works on a server, and the new administrator must set up two-factor', async () => {
  await empty();
  const server = { APP_ENV: 'staging', ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), SESSION_SECRET: 'a-secret-for-this-test' }, args = ['create', '--email', 'Boss@Example.com', '--name', 'The Boss'];
  const short = await command(args, 'short', server);
  assert.equal(short.code, 1); assert.match(short.out, /at least 10 characters/);
  assert.equal((await command(['create', '--email', 'boss@example.com'], undefined, server)).code, 1, 'a name is needed');
  const typed = await command([...args, '--password', 'a-long-password'], undefined, server);
  assert.equal(typed.code, 1, 'a password is not accepted as an argument'); assert.match(typed.out, /^Use: /);
  assert.equal(await kit.db.staffUser.count(), 0);

  const made = await command(args, undefined, server);
  assert.equal(made.code, 0, made.out); assert.match(made.out, /System: staging/);
  assert.ok(!made.out.includes('a-long-password'));
  const again = await command(args, undefined, server);
  assert.equal(again.code, 1); assert.match(again.out, /already an administrator/);

  const b = kit.browser(); b.origin = 'http://localhost:3001';
  assert.equal((await b.ok(b.post('/staff/login', { email: 'boss@example.com', password: 'a-long-password' }))).twoFactor, false);
  assert.equal((await b.get('/staff/users')).status, 403, 'nothing opens before two-factor');
});
test('a database it cannot reach gives a short message without the address or password', async () => {
  const r = await command(['create', '--email', 'a@example.com', '--name', 'A'], undefined, { DATABASE_URL: 'postgresql://someone:secret-word@127.0.0.1:1/none' });
  assert.equal(r.code, 1); assert.ok(!r.out.includes('secret-word'), r.out); assert.match(r.out, /Check DATABASE_URL/);
});
