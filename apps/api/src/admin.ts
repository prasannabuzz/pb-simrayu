import 'reflect-metadata';
import { createInterface } from 'node:readline';
import { text as readAll } from 'node:stream/consumers';
import { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { ZodError } from 'zod';
import { AppError } from './common/errors.ts';
import { loadConfig } from './config.ts';
import { Db } from './db/db.service.ts';
import { createFirstAdministrator, firstAdministrator } from './identity/first-administrator.ts';

// create --email <address> --name <full name>   makes the first administrator of a new system
// The password is typed when asked, or piped in. It is never an argument, because those stay in the shell's history.
const USE = 'Use: create --email you@example.com --name "Your Name"';

/** Asks without showing what is typed. */
function ask(question: string) {
  process.stderr.write(question);
  const rl = createInterface({ input: process.stdin, output: new Writable({ write: (_c, _e, done) => done() }), terminal: true });
  return new Promise<string>((resolve, reject) => {
    rl.once('SIGINT', () => { rl.close(); process.stderr.write('\n'); reject(new Error('Stopped. Nothing was created.')); });
    rl.question('', (answer) => { rl.close(); process.stderr.write('\n'); resolve(answer); });
  });
}
async function readPassword() {
  if (!process.stdin.isTTY) return (await readAll(process.stdin)).replace(/\r?\n$/, '');
  const first = firstAdministrator.shape.password.parse(await ask('Password, at least 10 characters (it stays hidden): '));
  if ((await ask('The same password again: ')) !== first) throw new Error('The two passwords differ. Nothing was created.');
  return first;
}
function readArguments() {
  try {
    const { positionals, values } = parseArgs({ allowPositionals: true, options: { email: { type: 'string' }, name: { type: 'string' } } });
    if (positionals.length === 1 && positionals[0] === 'create' && values.email && values.name) return { email: values.email, name: values.name };
  } catch { /* an option it does not know */ }
  throw new Error(USE);
}

let db: Db | undefined;
try {
  const who = firstAdministrator.omit({ password: true }).parse(readArguments());
  const config = loadConfig(), at = new URL(config.databaseUrl);
  console.log(`System: ${config.env}. Database: ${at.pathname.slice(1)} on ${at.hostname}.`);
  const password = await readPassword();
  db = new Db(config);
  const made = await createFirstAdministrator(db, { ...who, password });
  console.log(`${made.name} (${made.email}) is now the administrator.\nSign in at ${config.origins.ops} and set up two-factor. Then add a second administrator, who can help if you lose your phone.`);
} catch (e) {
  // Database errors can hold connection details, so only their code is shown.
  const known = e instanceof ZodError ? e.issues.map((i) => i.message).join('\n') : e instanceof AppError ? e.message : e instanceof Error && 'code' in e ? `The database did not accept this (${String(e.code)}). Check DATABASE_URL and that the tables exist.` : e instanceof Error ? e.message : 'Something went wrong';
  console.error(known);
  process.exitCode = 1;
} finally { await db?.$disconnect(); }
