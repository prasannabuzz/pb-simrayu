import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { after, before, test } from 'node:test';
import { createGate, goesTo, wifi } from './phone.mjs';

const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
let web, api, gate, port, seen, self;
before(async () => {
  web = createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }).end(`<html><head><title>é</title></head><body>http://localhost:${api.address().port}</body></html>`); });
  api = createServer((q, r) => {
    seen = q;
    if (q.url.includes('choose')) return r.writeHead(303, { location: `http://localhost:${web.address().port}/pay/1` }).end();
    r.writeHead(200, { 'content-type': 'application/json', 'set-cookie': 'a=1; Path=/' }).end(JSON.stringify({ url: `http://localhost:${web.address().port}/pay/1`, other: 'https://khalti.com' }));
  });
  const ports = { web: await listen(web), api: await listen(api) };
  // The port has to be known before the gate is made.
  const spare = createServer(); port = await listen(spare); await new Promise((r) => spare.close(r));
  gate = createGate({ host: '127.0.0.1', port, ...ports }); await new Promise((r) => gate.listen(port, '127.0.0.1', r));
  self = `http://127.0.0.1:${port}`;
});
after(() => { for (const s of [web, api, gate]) { s.close(); s.closeAllConnections(); } });
const raw = (path, headers = {}) => new Promise((ok, no) => request({ host: '127.0.0.1', port, path, headers }, (r) => { r.resume(); ok(r.statusCode); }).on('error', no).end());

test('staff pages, the test inbox and webhooks stay closed', () => {
  for (const p of ['/v1/ops/orders', '/v1/staff/sign-in', '/v1/cms/content', '/v1/mock/inbox', '/v1/mock/mail', '/v1/mock/pay', '/v1/webhooks/payments/khalti', '/V1/ops/orders', '/v1/OPS/orders', '/v1', '/v1/', '/v1//ops', '/v1/%6fps/orders', '/__nextjs_launch-editor']) assert.equal(goesTo(p), null, p);
  assert.equal(goesTo('/v1/mock/pay/X', 'POST'), null);
});
test('customers reach the shop, their orders and the test payment', () => {
  for (const p of ['/v1/destinations', '/v1/auth/session', '/v1/orders/S1/payments', '/v1/mock/pay/X/choose']) assert.equal(goesTo(p), 'api', p);
  for (const p of ['/', '/destinations/japan', '/_next/static/a.js']) assert.equal(goesTo(p), 'web', p);
});
test('a path cannot climb out of an open part', async () => {
  seen = null;
  for (const p of ['/v1/auth/../ops/orders', '/v1/auth/%2e%2e/ops/orders', '/v1/orders\\..\\ops']) assert.equal(await raw(p, { host: `127.0.0.1:${port}` }), 404, p);
  assert.equal(seen, null);
});
test('another name for this address is refused', async () => assert.equal(await raw('/', { host: `evil.example:${port}` }), 404));
test('addresses of this computer become the one the phone uses', async () => {
  const r = await fetch(`${self}/v1/orders/1/payments`, { method: 'POST', headers: { origin: self }, body: '{}' });
  assert.deepEqual(await r.json(), { url: `${self}/pay/1`, other: 'https://khalti.com' });
  assert.equal(r.headers.get('set-cookie'), 'a=1; Path=/');
  assert.equal(seen.headers.origin, `http://localhost:${web.address().port}`);
  assert.equal((await fetch(`${self}/v1/mock/pay/X/choose`, { redirect: 'manual' })).headers.get('location'), `${self}/pay/1`);
  const page = await (await fetch(self)).text();
  assert.match(page, /<head><script>crypto\.randomUUID/); assert.ok(page.includes(`<title>é</title></head><body>${self}</body></html>`));
});
test('another site keeps its own origin, so the API can refuse it', async () => {
  await fetch(`${self}/v1/orders`, { headers: { origin: 'http://evil.example' } });
  assert.equal(seen.headers.origin, 'http://evil.example');
});
test('the Wi-Fi address is a private one', () => {
  const v4 = (address, internal = false) => [{ family: 'IPv4', address, internal }];
  assert.equal(wifi({ lo0: v4('127.0.0.1', true), utun3: v4('10.8.0.2'), en1: v4('8.8.8.8'), en0: v4('192.168.1.3') }), '192.168.1.3');
  assert.equal(wifi({ lo0: v4('127.0.0.1', true) }), undefined);
});
