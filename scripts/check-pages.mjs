// Opens every page at phone and desktop size. Name apps to check only those, such as: npm run check:pages -- web concept-g
// Checks script errors, sideways scrolling, accessibility and links.
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { busyDay, sharer, testimonials } from './busy-day.mjs';
import { all, atOnce, start, watch } from './check-lib.mjs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const site = ['/', '/destinations', '/destinations?type=region', '/destinations?type=global', '/destinations/thailand', '/destinations/asia', '/destinations/global', '/plans/thailand-5gb-30d', '/plans/india-unlimited-7d', '/plans/india-5gb-30d-calls', '/compare', '/devices', '/checkout/thailand-5gb-30d', '/checkout/india-3gb-15d?topup=SR-DEMO', '/pay/none', '/orders/SR-DEMO', '/orders/SR-DEMO/top-up', '/track', '/sign-in', '/account', '/help', '/help/install', '/contact', '/about', '/blog', '/blog/how-much-data', '/policies/terms', '/policies/privacy', '/policies/refunds', '/policies/cookies', '/policies/payments', '/policies/usage'];
const extra = ['/compare?place=india', '/sign-in?new=1'], forms = ['/sign-in?reset=1', '/reset-password', '/reset-password?expired=1'];
const ops = ['/', '/orders', '/orders/SR-26412', '/orders/SR-26411', '/orders/SR-26406', '/fulfilment', '/transfers', '/refunds', '/suppliers', '/catalogue', '/pricing', '/customers', '/payments', '/promotions', '/support', '/reports', '/staff', '/audit'];
const opsNow = ['/', '/orders', '/fulfilment', '/transfers', '/refunds', '/support', '/catalogue', '/pricing', '/promotions', '/friend-codes', '/groups', '/suppliers', '/customers', '/payments', '/reconcile', '/reports', '/settings', '/staff', '/audit'];
const cmsNow = ['/', '/homepage', '/faqs', '/testimonials', '/feedback', '/destinations', '/destinations?open=japan', '/schedule', '/seo', '/content/new?type=blog', '/content/new?type=faq', '/content/new?type=banner'];
const cms = ['/', '/content/how-much-data', '/content/refunds', '/homepage', '/destinations', '/faqs', '/testimonials', '/media', '/seo', '/schedule', '/revisions'];
const routes = {
  index: ['/'],
  'concept-a': site,
  ...Object.fromEntries([...'bcdefghi'].map((c) => [`concept-${c}`, [...site, ...extra]])),
  'concept-j': [...site, ...extra, ...forms],
  'concept-k': [...site, ...extra, ...forms],
  'concept-l': [...site, ...extra, ...forms],
  'concept-m': [...site, ...extra, ...forms],
  'concept-n': [...site, ...extra, ...forms],
  'concept-o': [...site, ...extra, ...forms],
  'concept-p': [...site, ...extra, ...forms],
  'concept-q': [...site, ...extra, ...forms],
  'concept-r': [...site, ...extra, ...forms],
  'concept-s': [...site, ...extra, ...forms],
  web: [...site, ...extra, ...forms, '/account/invite', '/account/delete', '/friend/NOTREAL', '/stop-emails', '/stop-emails#t=x'].filter((r) => !/SR-DEMO|expired/.test(r)), // Real orders are added below.
  ops: opsNow, cms: cmsNow, 'preview-ops': ops, 'preview-cms': cms,
};
mkdirSync(new URL('../.checks', import.meta.url), { recursive: true });
const only = process.argv.slice(2), web = ['web', 'ops', 'cms'];
// Named apps start alone, so parts can run at the same time. The apps in the preview folder link to each other, so they start together.
const need = only.some((a) => !web.includes(a)) ? [...only, ...Object.keys(all).filter((a) => !web.includes(a))] : only;
const { urls, launch, stop, api } = await start(only.length ? Object.fromEntries(Object.entries(all).filter(([a]) => need.includes(a))) : all);
const jobs = Object.entries(routes).filter(([app]) => !only.length || only.includes(app)).flatMap(([app, list]) => list.flatMap((r) => [375, 1440].map((w) => ({ app, r, w }))));
let keys = {};
if (api && (!only.length || only.some((a) => ['web', 'cms'].includes(a)))) await testimonials(api);
if (api && (!only.length || only.includes('web'))) {
  const o = await api.buy('india-5gb-30d', 'someone.with.a.very.long.address.indeed@example.com'), { packages } = await api.send('/destinations/india'), q = { packageSlug: packages[0].slug };
  const quote = await api.send('/quotes', { body: q }), open = await api.send('/orders', { key: crypto.randomUUID(), body: { quoteId: quote.id, name: 'Test Person', email: 'test@example.com', phone: '9800000000', phoneSupportsEsim: true, acceptsTerms: true } });
  const esim = (await api.send(`/orders/${o.number}`, { token: o.token })).esims[0].id, [top] = await api.send(`/orders/${o.number}/esims/${esim}/top-ups`, { token: o.token });
  // A signed-in customer with a code, a friend who used it and a discount to spend.
  const c = await sharer(api, true), fq = await api.send('/quotes', { body: { ...q, coupon: c.code } }), fo = await api.send('/orders', { key: crypto.randomUUID(), body: { quoteId: fq.id, name: 'Friend', email: 'friend@example.com', phone: '9800000000', phoneSupportsEsim: true, acceptsTerms: true } });
  const { reference } = await api.send(`/orders/${fo.number}/payments`, { token: fo.accessToken, body: { method: 'mock' } }); await api.send(`/mock/pay/${reference}`, { body: { outcome: 'complete' } }); await api.send('/payments/returned', { body: { method: 'mock', query: { reference } } });
  await api.until('the thank-you', async () => { await api.hurry(); return (await api.send(`/mock/mail?to=${c.email}`)).some((m) => /off your next/.test(m.subject)); });
  jobs.push(...['/account', '/account/invite', '/account/delete', `/friend/${c.code}`].flatMap((r) => [375, 1440].map((w) => ({ app: 'web', r, w, cookie: c.cookie, name: `signed_in${r.startsWith('/friend') ? '_friend' : r.replaceAll('/', '_')}` }))));
  keys = { [o.number]: o.token, [open.number]: open.accessToken };
  for (const r of [`/orders/${o.number}`, `/orders/${o.number}/top-up`, `/checkout/${top.slug}?topup=${o.number}`, `/orders/${open.number}`, `/pay/${open.number}`, `/feedback/${o.number}`, `/feedback/${open.number}`]) jobs.push(...[375, 1440].map((w) => ({ app: 'web', r, w })));
}
if (api && (!only.length || only.includes('ops'))) {
  const { supplier, ...orders } = await busyDay(api);
  for (const r of [...Object.values(orders).map((o) => `/orders/${o.id}`), `/suppliers/${supplier.id}`]) jobs.push(...[375, 1440].map((w) => ({ app: 'ops', r, w, name: r.startsWith('/orders') ? `order_${Object.entries(orders).find(([, o]) => r.endsWith(o.id))[0]}` : 'supplier' })));
}
if (api && (!only.length || only.includes('cms'))) {
  const list = await api.act('admin', '/cms/entries'), pick = (type) => list.find((e) => e.type === type).id, post = await api.act('admin', '/cms/entries', { type: 'blog', slug: 'scheduled', title: 'A post that goes live later', summary: 'A summary.', body: 'Some text.\n\n## A heading\n\nMore text.' });
  await api.act('admin', `/cms/revisions/${post.revisions[0].id}/schedule`, { publishAt: new Date(Date.now() + 3 * 86_400_000) });
  for (const [name, id] of [['blog', pick('blog')], ['policy', pick('policy')], ['faq', pick('faq')], ['guide', pick('guide')], ['scheduled', post.id]]) jobs.push(...[375, 1440].map((w) => ({ app: 'cms', r: `/content/${id}`, w, name })));
}
// Each worker has its own Chrome with one page open. Tabs that share a Chrome hide each other, and a hidden tab may never finish its picture.
const open = async () => {
  const b = await launch();
  if (api && (!only.length || only.some((a) => ['ops', 'cms'].includes(a)))) { const page = await b.newPage(); await api.as(page, 'admin'); await page.close(); }
  return b;
};
/** Pictures are for people to look at. One that Chrome never finishes is a warning, because the checks of that page are already done. */
const picture = (page, path) => { let t; return Promise.race([page.screenshot({ path, fullPage: true }).then(() => true, (e) => e.message), new Promise((r) => { t = setTimeout(r, 20_000, 'no answer in 20 seconds'); })]).finally(() => clearTimeout(t)); };
const total = jobs.length, problems = [], links = new Set();
// The website keeps answers for a minute, and it was opened before the testimonials existed. So the homepage goes last, and waits until it shows them.
const isHome = (j) => j.app === 'web' && j.r === '/'; jobs.sort((a, b) => isHome(a) - isHome(b));
let shown;
const testimonialsShown = async () => { for (const end = Date.now() + 80_000; Date.now() < end; await new Promise((r) => setTimeout(r, 1000))) if ((await (await fetch(urls.web)).text()).includes('What travellers say')) return true; return false; };
async function worker() {
  let browser = await open();
  for (let j; (j = jobs.shift()); ) {
    const own = j.cookie && (await browser.createBrowserContext()), page = await (own || browser).newPage(), found = []; // A signed-in customer gets a browser of their own.
    if (own) { const [name, value] = j.cookie.split('='); await page.setCookie({ name, value, domain: 'localhost', path: '/', httpOnly: true }); }
    watch(page, found, new Set(j.app === 'web' && j.r === '/pay/none' ? [404] : []));
    if (j.app === 'web') await page.evaluateOnNewDocument((k) => localStorage.setItem('simrayu-orders', k), JSON.stringify(keys));
    try {
      if (api && isHome(j) && !(await (shown ??= testimonialsShown()))) found.push('the testimonials never appeared');
      await page.setViewport({ width: j.w, height: j.w < 500 ? 812 : 900 });
      await page.goto(urls[j.app] + (j.r === '/' ? '' : j.r), { waitUntil: 'networkidle0', timeout: 20000 });
      // Order numbers are random, and some are wider than others. Measure with the widest one, then put the real ones back.
      const over = await page.evaluate(() => {
        const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), was = [];
        while (texts.nextNode()) { const n = texts.currentNode; if (/SR-[A-Z0-9]{8}/.test(n.data) && !/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName)) was.push([n, n.data]); }
        for (const [n, text] of was) n.data = text.replace(/SR-[A-Z0-9]{8}/g, 'SR-WWWWWWWW');
        const wide = document.documentElement.scrollWidth - innerWidth;
        for (const [n, text] of was) n.data = text;
        return wide;
      });
      if (over > 0) found.push(`scrolls sideways by ${over}px`);
      if (j.app === 'web' && await page.evaluate(() => [...document.querySelectorAll('main > *, main > * > *')].some((e) => e.getBoundingClientRect().right > innerWidth))) found.push('something is wider than the page');
      (await page.$$eval('a[href^="/"]', (a) => a.map((x) => x.getAttribute('href')))).forEach((h) => links.add(new URL(h, urls[j.app]).href));
      await page.evaluate(axe);
      const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')} (${v.nodes.length})`));
      found.push(...bad);
      // The website's other colour themes change only colours, so reading contrast is what can go wrong.
      if (j.app === 'web') found.push(...await page.evaluate(async () => {
        const html = document.documentElement, used = html.dataset.theme, out = [], still = document.head.appendChild(document.createElement('style'));
        still.textContent = '* { transition: none !important; }'; // or colours would be measured halfway
        for (const t of 'jklmnopqr') if (t !== used) { html.dataset.theme = t; for (const v of (await window.axe.run(document, { runOnly: ['color-contrast'] })).violations) out.push(`theme ${t}, ${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')} (${v.nodes.length})`); }
        html.dataset.theme = used; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); still.remove(); // the picture comes next, so the colours must be back
        return out;
      }));
      const taken = await picture(page, fileURLToPath(new URL(`../.checks/${j.app}${j.name ? `_${j.name}` : j.r.replace(/[^a-zA-Z0-9]+/g, '_')}-${j.w}.png`, import.meta.url)));
      if (taken !== true) { console.log(`Warning: no picture of ${j.app}${j.r} at ${j.w}: ${taken}`); browser.process()?.kill('SIGKILL'); browser = await open(); }
    } catch (e) { found.push(`could not check: ${e.message}`); }
    await page.close().catch(() => {}); // Its Chrome may have been replaced.
    if (found.length) problems.push(`${j.app}${j.r} at ${j.w}\n  ${[...new Set(found)].join('\n  ')}`);
  }
}
try {
  await Promise.all(Array.from({ length: atOnce }, worker));
  const list = [...links];
  await Promise.all(Array.from({ length: 10 }, async () => { for (let l; (l = list.pop()); ) { const r = await fetch(l); if (r.status !== 200) problems.push(`broken link ${r.status} ${l}`); } }));
} finally { await stop(); }
console.log(problems.sort().join('\n') || 'No problems');
console.log(`\n${total} page views, ${links.size} links, ${problems.length} with problems`);
process.exit(problems.length ? 1 : 0); // Chrome can leave a connection open, which would keep this waiting forever
