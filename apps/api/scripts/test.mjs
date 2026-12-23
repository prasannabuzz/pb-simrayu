// Builds once, fills one template database, then runs the test files side by side, each on its own copy.
import { spawnSync } from 'node:child_process';
import { globSync } from 'node:fs';
import pg from 'pg';

const cwd = new URL('..', import.meta.url), base = process.env.TEST_DATABASE_URL ?? 'postgresql://simrayu:simrayu-local@127.0.0.1:5433/simrayu';
const template = 'simrayu_test_template', url = new URL(base);
const run = (cmd, args, env = {}) => { const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } }); if (r.status) process.exit(r.status ?? 1); };

run('npx', ['tsc']);
const db = new pg.Client({ connectionString: base });
await db.connect().catch(() => { console.error('PostgreSQL is not running. Start it with: npm run services'); process.exit(1); });
// Only databases this script made. The names cannot match a real one.
const { rows } = await db.query("SELECT datname FROM pg_database WHERE datname LIKE 'simrayu\\_test\\_%'");
for (const { datname } of rows) await db.query(`DROP DATABASE "${datname}" WITH (FORCE)`);
await db.query(`CREATE DATABASE ${template}`);
await db.end();
url.pathname = `/${template}`;
const env = { APP_ENV: 'test', LOG_LEVEL: process.env.LOG_LEVEL ?? 'silent', DATABASE_URL: url.href };
run('npx', ['prisma', 'migrate', 'deploy'], { ...env, PRISMA_HIDE_UPDATE_MESSAGE: '1' });
run(process.execPath, ['dist/seed.js'], env);
// TypeScript does not notice a column that is in the migrations but not in the schema, or the other way round.
run('npx', ['prisma', 'migrate', 'diff', '--from-config-datasource', '--to-schema', 'prisma/schema.prisma', '--exit-code'], env);

const only = process.argv.slice(2), files = globSync('dist/**/*.test.js', { cwd }).filter((f) => !only.length || only.some((o) => f.includes(o))).sort();
run(process.execPath, ['--test', '--test-concurrency=4', '--enable-source-maps', ...files], env);
