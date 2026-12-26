// Builds the app's pictures and colours from the brand folder, the website's themes and the flag set the website uses. Run it after either changes. The results are committed.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import sharp from 'sharp';

const at = (p) => new URL(p, import.meta.url).pathname.replaceAll('%20', ' ');
const logo = (n, folder = 'logo') => readFileSync(at(`../../../brand/${folder}/simrayu-${n}.svg`)), out = (n) => at(`../assets/${n}`);
// The trial logos of the themes that have their own, and the dark colour behind them.
const trials = { k: ['trials/v3-rhododendron', '#1e2126'], l: ['trials/v4-indigo-dusk', '#1c1b3a'], m: ['trials/v6-ocean-coral', '#0e2433'] };
const PINE = '#003522';

// ── Colours: only the plain values, not the web's roles ──
const css = readFileSync(at('../../../brand/tokens.css'), 'utf8');
const colours = [...css.matchAll(/--sr-([a-z]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(([, name, hex]) => `  ${name}: '${hex}',`);
mkdirSync(at('../src/theme'), { recursive: true });
writeFileSync(at('../src/theme/brand.ts'), `// Made from brand/tokens.css by scripts/make-assets.mjs. Do not edit.\nexport const brand = {\n${colours.join('\n')}\n} as const;\n`);

// ── Themes: worked out from the website's CSS, because a phone can't read it ──
const read = (text, kind) => Object.fromEntries([...text.matchAll(new RegExp(`--${kind}-([\\w-]+):\\s*([^;]+);`, 'g'))].map(([, name, value]) => [name, value.trim()]));
const themeCss = readFileSync(at('../../web/app/themes.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const blocks = [...themeCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, who, body]) => ({ who, body }));
const base = { ...Object.fromEntries([...css.matchAll(/--sr-([a-z]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(([, n, hex]) => [n, hex])), ...read(readFileSync(at('../../../packages/ui/src/theme.css'), 'utf8').match(/--color-muted:[^;]+;/)[0], 'color'), ...read(readFileSync(at('../../../packages/kit/src/theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), 'color') };
const wanted = ['pine', 'forest', 'emerald', 'lime', 'mint', 'mist', 'ink', 'muted', 'panel', 'haze', 'buy', 'on-buy', 'good', 'good-soft', 'on-good-soft'];
const plain = (all, value) => {
  const other = value.match(/^var\(--color-([\w-]+)\)$/), faint = value.match(/^color-mix\(in oklab, (#[0-9a-f]{6}) (\d+)%, transparent\)$/);
  if (other) return plain(all, all[other[1]]);
  // Solid, as it looks on white: the app also puts these on dark cards.
  if (faint) return `#${[1, 3, 5].map((i) => Math.round(255 + (parseInt(faint[1].slice(i, i + 2), 16) - 255) * (faint[2] / 100)).toString(16).padStart(2, '0')).join('')}`;
  if (/^#[0-9a-f]{3}$/i.test(value)) return value.replace(/[0-9a-f]/gi, '$&$&');
  if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`The app can't use the colour ${value}`);
  return value;
};
const camel = (n) => n.replace(/-(\w)/g, (_, c) => c.toUpperCase());
const themes = Object.fromEntries([...'jklmnopqr'].map((id) => {
  const own = blocks.filter((b) => b.who.trim() === ':root' || b.who.split(',').some((w) => w.trim() === `[data-theme="${id}"]`));
  const all = Object.assign({}, base, ...own.map((b) => read(b.body, 'color'))), scene = Object.assign({}, ...own.map((b) => read(b.body, 'scene')));
  return [id, { color: Object.fromEntries(wanted.map((n) => [camel(n), plain(all, all[n])])), scene: Object.fromEntries(Object.entries(scene).map(([n, v]) => [camel(n), plain(all, v)])) }];
}));
const line = (o) => `{ ${Object.entries(o).map(([k, v]) => `${k}: '${v}'`).join(', ')} }`;
writeFileSync(at('../src/theme/themes.ts'), `// Made from apps/web/app/themes.css by scripts/make-assets.mjs. Do not edit.\nexport const themes = {\n${Object.entries(themes).map(([id, t]) => `  ${id}: {\n    color: ${line(t.color)},\n    scene: ${line(t.scene)},\n  },`).join('\n')}\n};\n`);

// ── Icon, launch screen and logo ──
const mark = (n, width, folder) => sharp(logo(n, folder), { density: 600 }).resize({ width }).png().toBuffer();
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const plate = async (file, size, picture) => sharp({ create: { width: size, height: size, channels: 4, background: clear } }).composite([{ input: await picture }]).png({ compressionLevel: 9 }).toFile(out(file));
for (const [end, folder, dark] of [['', 'logo', PINE], ...Object.entries(trials).map(([id, [folder, dark]]) => [`-${id}`, folder, dark])]) {
  await sharp({ create: { width: 1024, height: 1024, channels: 3, background: dark } }).composite([{ input: await mark('icon-reverse', 573, folder) }]).removeAlpha().png().toFile(out(`icon${end}.png`)); // Apple refuses icons with see-through parts.
  await plate(`android-front${end}.png`, 1024, mark('icon-reverse', 460, folder));
  await plate(`launch${end}.png`, 600, mark('icon-reverse', 480, folder));
  writeFileSync(out(`logo${end}.png`), await mark('horizontal-color', 600, folder));
}
await plate('android-mono.png', 1024, mark('icon-mono-white', 460)); // The phone colours this one itself.

// ── Flags ──
const from = path.join(path.dirname(createRequire(import.meta.url).resolve('flag-icons/package.json')), 'flags/4x3');
const codes = readdirSync(from).map((f) => f.replace('.svg', '')).filter((c) => /^[a-z]{2}$/.test(c));
mkdirSync(out('flags'), { recursive: true });
await Promise.all(codes.map((c) => sharp(path.join(from, `${c}.svg`), { density: 96 }).resize(160, 120).png({ palette: true, colours: 64, compressionLevel: 9 }).toFile(out(`flags/${c}.png`))));
writeFileSync(at('../src/components/flags.ts'), `// Made by scripts/make-assets.mjs. Do not edit.\nimport type { ImageSourcePropType } from 'react-native';\nexport const flags: Record<string, ImageSourcePropType> = {\n${codes.map((c) => `  '${c}': require('../../assets/flags/${c}.png'),`).join('\n')}\n};\n`);
console.log(`${colours.length} colours, ${Object.keys(themes).length} themes, ${codes.length} flags`);
