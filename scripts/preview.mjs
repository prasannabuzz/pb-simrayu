// Starts the design index, the nineteen website designs and the earlier portals in the preview folder. Open http://localhost:3003
// Add --built to serve the builds from `npm run build:preview` instead of the development servers.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import './sync-brand.mjs';
const root = fileURLToPath(new URL('..', import.meta.url));
const mode = process.argv.includes('--built') ? 'start' : 'dev';
const running = [['index', 3003], ...[...'abcdefghij'].map((c, i) => [`concept-${c}`, 3201 + i]), ['concept-k', 3213], ['concept-l', 3214], ['concept-m', 3215], ['concept-n', 3216], ['concept-o', 3217], ['concept-p', 3218], ['concept-q', 3219], ['concept-r', 3220], ['concept-s', 3221], ['ops', 3211], ['cms', 3212]].map(([app, port]) => spawn(process.execPath, [`${root}node_modules/next/dist/bin/next`, mode, '-p', String(port)], { cwd: `${root}preview/${app.startsWith('concept-') ? 'web/' : ''}${app}`, stdio: 'inherit' }));
const stop = () => running.forEach((p) => p.kill());
running.forEach((p) => p.on('exit', (code) => { stop(); if (code) process.exitCode = code; }));
process.on('SIGINT', stop); process.on('SIGTERM', stop);
