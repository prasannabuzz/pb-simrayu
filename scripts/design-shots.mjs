// Takes the pictures used on the design index page. Add `portals` to retake only the earlier Operations and CMS, or letters such as `k` to retake only those designs. Run after `npm run build:preview`, then build the index again.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { start } from './check-lib.mjs';
const out = new URL('../preview/index/public/shots/', import.meta.url);
mkdirSync(out, { recursive: true });
const pages = { home: '', places: '/destinations', plans: '/destinations/thailand', checkout: '/checkout/thailand-5gb-30d', order: '/orders/SR-DEMO', account: '/account' };
const letters = [...'abcdefghijklmnopqrs'], named = letters.filter((c) => process.argv.includes(c)), portals = named.length ? [] : ['ops', 'cms'];
const designs = process.argv.includes('portals') ? [] : named.length ? named : letters;
const { urls, browser, stop } = await start(Object.fromEntries(designs.map((c, i) => [`concept-${c}`, 4301 + i]).concat(portals.map((p, i) => [`preview-${p}`, 4321 + i]))));
try {
  await Promise.all(designs.map((c) => [c, `concept-${c}`]).flatMap(([c, app]) => [['desktop', 1440, 1000], ['phone', 375, 812]].map(async ([size, width, height]) => {
    const page = await (await browser.createBrowserContext()).newPage();
    await page.setViewport({ width, height, deviceScaleFactor: size === 'phone' ? 2 : 1 });
    await page.goto(urls[app] + '/help', { waitUntil: 'networkidle0' });
    await page.evaluate(() => { const k = 'simrayu-prototype-v1'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), signedIn: true })); localStorage.setItem('simrayu-trip-v1', JSON.stringify({ now: { from: '2027-01-10', to: '2027-01-20' }, orders: {} })); }); // Concept F needs a trip to show
    for (const [id, path] of Object.entries(pages)) {
      await page.goto(urls[app] + path, { waitUntil: 'networkidle0' });
      await new Promise((r) => setTimeout(r, 1000)); // let the map and the blinds settle
      await page.screenshot({ path: fileURLToPath(new URL(`${c}-${id}-${size}.webp`, out)), type: 'webp', quality: 82 });
    }
  })));
  // The earlier portals, front page only.
  await Promise.all(portals.flatMap((p) => [['desktop', 1440, 1000], ['phone', 375, 812]].map(async ([size, width, height]) => {
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: size === 'phone' ? 2 : 1 });
    await page.goto(urls[`preview-${p}`], { waitUntil: 'networkidle0' });
    await page.screenshot({ path: fileURLToPath(new URL(`${p}-home-${size}.webp`, out)), type: 'webp', quality: 82 });
  })));
} finally { await stop(); }
console.log('Saved to preview/index/public/shots');
