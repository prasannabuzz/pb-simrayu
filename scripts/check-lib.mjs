import { createServer, request } from 'node:http';
// Starts the built apps on spare ports and opens Chrome. Used by the two check scripts.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { startApi } from './check-api.mjs';

/** Pages open at the same time. Fewer on a small computer, where pages would otherwise be too slow and fail for no reason. */
export const atOnce = Math.min(8, availableParallelism());
const root = fileURLToPath(new URL('..', import.meta.url));
const letters = [...'abcdefghijklmnopqrs'], concept = (c) => `concept-${c}`;
/** Ports for checking everything. The designs share one address, as they do in the preview: a small proxy stands in for the index's own forwarding, so checks can run while the preview is open. */
export const all = { web: 4104, ops: 4106, cms: 4102, front: 4100, index: 4103, ...Object.fromEntries(letters.map((c, i) => [concept(c), 4110 + i])), 'preview-ops': 4140, 'preview-cms': 4141 };
export async function start(ports = all) {
  for (const p of Object.values(ports)) { let busy = true; try { await fetch(`http://localhost:${p}`); } catch { busy = false; } if (busy) throw new Error(`Port ${p} is in use. Stop whatever is using it first.`); }
  const at = (a) => `http://localhost:${ports[a]}`;
  const front = ports.front ? at('front') : null;
  const proxy = front && createServer((q, a) => { const c = q.url.match(/^\/(concept-[a-s]|ops|cms)(?=[/?]|$)/)?.[1], app = !c ? 'index' : c.startsWith('concept') ? c : `preview-${c}`; q.pipe(request({ port: ports[app], path: q.url, method: q.method, headers: q.headers }, (x) => { a.writeHead(x.statusCode, x.headers); x.pipe(a); }).on('error', () => { a.writeHead(502); a.end(); })); }).listen(ports.front);
  const apps = Object.entries(ports).filter(([a]) => a !== 'front');
  const urls = { index: front, web: ports.web && at('web'), ops: ports.ops && at('ops'), cms: ports.cms && at('cms'), ...Object.fromEntries(letters.map((c) => [concept(c), `${front ?? at(concept(c))}/concept-${c}`])), ...Object.fromEntries(['ops', 'cms'].map((p) => [`preview-${p}`, `${front ?? at(`preview-${p}`)}/${p}`])) };
  const api = ['web', 'ops', 'cms'].some((a) => ports[a]) ? await startApi(Object.fromEntries(['web', 'ops', 'cms'].filter((a) => ports[a]).map((a) => [a, at(a)])), at(['web', 'ops', 'cms'].find((a) => ports[a]))) : null; // The designs in the preview folder have no API.
  const servers = apps.map(([a, p]) => spawn(process.execPath, [`${root}node_modules/next/dist/bin/next`, 'start', '-p', String(p)], { cwd: `${root}${/^(index|concept-|preview-)/.test(a) ? 'preview' : 'apps'}/${a.startsWith('concept-') ? 'web/' : ''}${a.replace('preview-', '')}`, stdio: 'ignore', env: { ...process.env, ...(api && { API_URL: api.url }) } }));
  const chrome = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (!existsSync(chrome)) throw new Error('Set CHROME_PATH to a Chrome executable');
  let browser;
  const opened = new Set();
  /** Another Chrome. `stop` closes it too. */
  const launch = async () => { const b = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 60_000 }); opened.add(b); return b; };
  const stop = async () => { await Promise.race([Promise.allSettled([...opened].map((b) => b.close())), new Promise((r) => setTimeout(r, 3000))]); opened.forEach((b) => b.process()?.kill('SIGKILL')); /* Chrome sometimes never finishes closing */ proxy?.close(); proxy?.closeAllConnections(); servers.forEach((s) => s.kill()); await api?.stop(); };
  try {
    for (const [a] of apps) for (let i = 0; ; i++) { try { await fetch(at(a)); break; } catch { if (i > 60) throw new Error(`${a} did not start`); await new Promise((r) => setTimeout(r, 200)); } }
    browser = await launch();
  } catch (e) { await stop(); throw e; }
  return { urls, browser, launch, stop, api };
}
/** Collects problems. `allowed` holds the error statuses a check causes on purpose; 0 stands for no answer at all. */
export function watch(page, out, allowed = new Set()) {
  page.on('console', (m) => { if (m.type() === 'error' && !(/^Failed to load resource/.test(m.text()) && (allowed.has(Number(m.text().match(/status of (\d+)/)?.[1])) || (allowed.has(0) && /net::ERR_FAILED/.test(m.text()))))) out.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => out.push(`error: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400 && !allowed.has(r.status())) out.push(`${r.status()} ${r.url()}`); });
}
