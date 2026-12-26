// Copies the official logo files into each app. brand/logo is the only source, except for the concepts that try other guidelines: K (v3), L (v4) and M (v6).
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
const other = { 'preview/web/concept-k': ['trials/v3-rhododendron', 'charcoal'], 'preview/web/concept-l': ['trials/v4-indigo-dusk', 'ink'], 'preview/web/concept-m': ['trials/v6-ocean-coral', 'midnight'] }; // their folder in brand, and their name for the dark app icon
const files = ['horizontal-color', 'horizontal-reverse-transparent', 'icon-color', 'icon-reverse', 'app-icon-light', 'app-icon-pine'];
for (const app of ['apps/web', 'apps/ops', 'apps/cms', 'preview/index', 'preview/ops', 'preview/cms', ...[...'abcdefghijklmnopqr'].map((c) => `preview/web/concept-${c}`)]) {
  const out = new URL(`../${app}/public/brand/`, import.meta.url);
  mkdirSync(out, { recursive: true });
  // Unchanged files are left alone, so several builds can run at the same time.
  const [folder, dark] = other[app] ?? ['logo', 'pine'];
  for (const f of files.map((x) => x.replace('pine', dark))) { const from = new URL(`../brand/${folder}/simrayu-${f}.svg`, import.meta.url), to = new URL(`simrayu-${f}.svg`, out); if (!existsSync(to) || !readFileSync(to).equals(readFileSync(from))) { const tmp = new URL(`${to}.${process.pid}`); copyFileSync(from, tmp); renameSync(tmp, to); } }
}
// Emails carry the logo as a PNG, because many email apps cannot show SVG. This copy is committed, so the API can be deployed on its own.
copyFileSync(new URL('../brand/logo/simrayu-horizontal-color.png', import.meta.url), new URL('../apps/api/assets/email-logo.png', import.meta.url));
