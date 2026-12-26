// Lets a phone on the same Wi-Fi use the website and the app that run on this computer: `npm run phone`.
// The local API holds staff accounts with known passwords and everyone's test emails, so it only answers this computer.
// This small server stands in front of it and passes on what customers use, and nothing else.
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import { networkInterfaces } from 'node:os';
import { pathToFileURL } from 'node:url';

/** The app on a real phone looks for this port too (apps/mobile/src/lib/config.ts). */
export const PORT = 3080;
const customers = new Set(['app-config', 'auth', 'content', 'destinations', 'devices', 'esims', 'health', 'orders', 'packages', 'payment-methods', 'payments', 'quotes', 'referrals', 'support']);

/** Where a path goes: the API, the website, or nowhere. New parts of the API stay closed until they are added above. */
export function goesTo(path, method = 'GET') {
  const [first, part, ...rest] = path.split('/').slice(1);
  if (first.toLowerCase() === 'v1') return customers.has(part) || (part === 'mock' && rest[0] === 'pay' && rest[1] && method === 'GET') ? 'api' : null;
  return first.startsWith('__nextjs') ? null : 'web'; // Next's own tools, such as opening a file in the editor.
}
/** Browsers give these only to https pages and to "localhost", so a page on a Wi-Fi address has to do without them. */
const missing = `<script>crypto.randomUUID??=()=>{const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');return[h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-')};navigator.clipboard||Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('Copying needs https'))}})</script>`;

export function createGate({ host, port, web = 3000, api = 4000 }) {
  const self = `http://${host}:${port}`, ports = { web, api };
  const outside = (s) => s.replaceAll(new RegExp(`http://(?:localhost|127\\.0\\.0\\.1):(?:${web}|${api})(?!\\d)`, 'g'), self);
  const inside = (q, to) => {
    const headers = { ...q.headers, host: `localhost:${ports[to]}`, 'accept-encoding': 'identity' }, site = `http://localhost:${web}`;
    // Only our own address is translated. Another site's address stays, so the API still refuses it.
    if (headers.origin === self) headers.origin = site;
    if (headers.referer?.startsWith(`${self}/`)) headers.referer = site + headers.referer.slice(self.length);
    return headers;
  };
  const say = (res, status, text) => { if (res.headersSent) return res.destroy(); res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' }).end(text); };
  /** The path as the server behind will read it, or null. Another name for this address could be another site's trick. */
  const read = (q) => { if (q.headers.host !== `${host}:${port}` || !q.url.startsWith('/')) return null; try { return new URL(self + q.url); } catch { return null; } };

  const server = createServer((q, res) => {
    const url = read(q), to = url && goesTo(url.pathname, q.method);
    if (!to) return say(res, 404, 'This page is only available on the computer that runs SIMrayu.');
    const on = request({ host: 'localhost', port: ports[to], path: url.pathname + url.search, method: q.method, headers: inside(q, to) }, (r) => {
      const headers = { ...r.headers }, type = headers['content-type'] ?? '';
      if (headers.location) headers.location = outside(headers.location);
      if (!/^(text\/html|text\/x-component|application\/json)/.test(type) || q.method === 'HEAD') { res.writeHead(r.statusCode, headers); return r.on('error', () => res.destroy()).pipe(res); }
      const parts = [];
      r.on('data', (d) => parts.push(d)).on('error', () => say(res, 502, 'The answer was cut off. Try again.')).on('end', () => {
        let body = outside(Buffer.concat(parts).toString('utf8'));
        if (to === 'web' && type.startsWith('text/html')) body = body.replace(/<head[^>]*>/, (head) => head + missing);
        delete headers['transfer-encoding']; delete headers.etag;
        if (![204, 304].includes(r.statusCode)) headers['content-length'] = Buffer.byteLength(body);
        res.writeHead(r.statusCode, headers).end(body);
      });
    });
    on.on('error', () => say(res, 502, to === 'api' ? 'The API is not running. Start it with: npm run dev:api' : 'The website is not running. Start it with: npm run dev:web'));
    res.on('close', () => on.destroy());
    q.pipe(on);
  });
  // The website's development server tells open pages about changes this way.
  server.on('upgrade', (q, socket, head) => {
    const url = read(q);
    if (!url?.pathname.startsWith('/_next/') || (q.headers.origin && q.headers.origin !== self)) return socket.destroy();
    const on = connect(web, 'localhost', () => {
      on.write(`GET ${url.pathname + url.search} HTTP/1.1\r\n${Object.entries(inside(q, 'web')).map(([k, v]) => `${k}: ${v}\r\n`).join('')}\r\n`);
      on.write(head); on.pipe(socket).pipe(on);
    });
    for (const [a, b] of [[on, socket], [socket, on]]) a.on('error', () => b.destroy()).on('close', () => b.destroy());
  });
  return server;
}

/** This computer's address on the Wi-Fi. Only home and office networks count. */
export const wifi = (all = networkInterfaces()) => Object.entries(all).filter(([name]) => !/^(utun|bridge|docker|veth|vmnet|br-)/.test(name)).flatMap(([, list]) => list).find((x) => x.family === 'IPv4' && !x.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(x.address))?.address;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const host = process.argv[2] ?? wifi();
  if (!host) { console.error('No Wi-Fi address found. Connect to the Wi-Fi, or give the address: npm run phone -- 192.168.1.20'); process.exit(1); }
  const up = (port, path) => fetch(`http://localhost:${port}${path}`, { signal: AbortSignal.timeout(20_000) }).then(() => true, () => false);
  createGate({ host, port: PORT }).on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Is this already running?` : e.message); process.exit(1); }).listen(PORT, host, async () => {
    console.log(`\nOn a phone on the same Wi-Fi, open:  http://${host}:${PORT}\n\nThe app in Expo Go finds it by itself.\nAnyone on this Wi-Fi can open it, but not Operations, the CMS or the test inbox. Press Ctrl+C to stop.\n`);
    const [site, api] = await Promise.all([up(3000, '/'), up(4000, '/v1/health')]);
    if (!site) console.log('The website is not running yet: npm run dev:web');
    if (!api) console.log('The API is not running yet: npm run services, then npm run dev:api');
  });
}
