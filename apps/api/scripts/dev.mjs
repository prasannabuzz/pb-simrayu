// Runs the compiler, the API and the worker together, and restarts them when code changes.
import { spawn, spawnSync } from 'node:child_process';

const cwd = new URL('..', import.meta.url), bin = (n) => new URL(`../../../node_modules/.bin/${n}`, import.meta.url).pathname.replaceAll('%20', ' ');
const first = spawnSync(bin('tsc'), [], { cwd, stdio: 'inherit' });
if (first.status) process.exit(first.status);
const run = (cmd, args) => spawn(cmd, args, { cwd, stdio: 'inherit' });
const node = (file) => run(process.execPath, ['--env-file-if-exists=.env', '--enable-source-maps', '--watch-path=dist', '--watch-preserve-output', `dist/${file}.js`]);
const children = [run(bin('tsc'), ['--watch', '--preserveWatchOutput']), node('main'), node('worker')];
const stop = () => children.forEach((c) => c.kill('SIGTERM'));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, stop);
