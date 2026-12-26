// Copies the official logo files into each app. brand/logo is the only source, except for Concept K, which tries the guidelines v3 logos in brand/logo-v3.
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
const files = ['horizontal-color', 'horizontal-reverse-transparent', 'icon-color', 'icon-reverse', 'app-icon-light', 'app-icon-pine'];
for (const app of ['apps/web', 'apps/ops', 'apps/cms', 'preview/index', 'preview/ops', 'preview/cms', ...[...'abcdefghijk'].map((c) => `preview/concept-${c}`)]) {
  const out = new URL(`../${app}/public/brand/`, import.meta.url);
  mkdirSync(out, { recursive: true });
  // Unchanged files are left alone, so several builds can run at the same time.
  const v3 = app === 'preview/concept-k';
  for (const f of v3 ? files.map((x) => x.replace('pine', 'charcoal')) : files) { const from = new URL(`../brand/${v3 ? 'logo-v3' : 'logo'}/simrayu-${f}.svg`, import.meta.url), to = new URL(`simrayu-${f}.svg`, out); if (!existsSync(to) || !readFileSync(to).equals(readFileSync(from))) { const tmp = new URL(`${to}.${process.pid}`); copyFileSync(from, tmp); renameSync(tmp, to); } }
}
// Emails carry the logo as a PNG, because many email apps cannot show SVG. This copy is committed, so the API can be deployed on its own.
copyFileSync(new URL('../brand/logo/simrayu-horizontal-color.png', import.meta.url), new URL('../apps/api/assets/email-logo.png', import.meta.url));
