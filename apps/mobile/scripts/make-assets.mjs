// Builds the app's pictures and colours from the brand folder and the flag set the website uses. Run it after either changes. The results are committed.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import sharp from 'sharp';

const at = (p) => new URL(p, import.meta.url).pathname.replaceAll('%20', ' ');
const logo = (n) => readFileSync(at(`../../../brand/logo/simrayu-${n}.svg`)), out = (n) => at(`../assets/${n}`);
const PINE = '#003522';

// ── Colours: only the plain values, not the web's roles ──
const css = readFileSync(at('../../../brand/tokens.css'), 'utf8');
const colours = [...css.matchAll(/--sr-([a-z]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(([, name, hex]) => `  ${name}: '${hex}',`);
mkdirSync(at('../src/theme'), { recursive: true });
writeFileSync(at('../src/theme/brand.ts'), `// Made from brand/tokens.css by scripts/make-assets.mjs. Do not edit.\nexport const brand = {\n${colours.join('\n')}\n} as const;\n`);

// ── Icon, launch screen and logo ──
const mark = (n, width) => sharp(logo(n), { density: 600 }).resize({ width }).png().toBuffer();
const plate = async (file, size, n, width, background) => sharp({ create: { width: size, height: size, channels: 4, background } }).composite([{ input: await mark(n, width) }]).png({ compressionLevel: 9 }).toFile(out(file));
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
await sharp({ create: { width: 1024, height: 1024, channels: 3, background: PINE } }).composite([{ input: await mark('icon-reverse', 573) }]).removeAlpha().png().toFile(out('icon.png')); // Apple refuses icons with see-through parts.
await plate('android-front.png', 1024, 'icon-reverse', 460, clear);
await plate('android-mono.png', 1024, 'icon-mono-white', 460, clear);
await plate('launch.png', 600, 'icon-reverse', 480, clear);
writeFileSync(out('logo.png'), await mark('horizontal-color', 600));

// ── Flags ──
const from = path.join(path.dirname(createRequire(import.meta.url).resolve('flag-icons/package.json')), 'flags/4x3');
const codes = readdirSync(from).map((f) => f.replace('.svg', '')).filter((c) => /^[a-z]{2}$/.test(c));
mkdirSync(out('flags'), { recursive: true });
await Promise.all(codes.map((c) => sharp(path.join(from, `${c}.svg`), { density: 96 }).resize(160, 120).png({ palette: true, colours: 64, compressionLevel: 9 }).toFile(out(`flags/${c}.png`))));
writeFileSync(at('../src/components/flags.ts'), `// Made by scripts/make-assets.mjs. Do not edit.\nimport type { ImageSourcePropType } from 'react-native';\nexport const flags: Record<string, ImageSourcePropType> = {\n${codes.map((c) => `  '${c}': require('../../assets/flags/${c}.png'),`).join('\n')}\n};\n`);
console.log(`${colours.length} colours, ${codes.length} flags`);
