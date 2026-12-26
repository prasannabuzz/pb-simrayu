import { readFileSync } from 'node:fs';
import path from 'node:path';
import chosen from '../../web/theme.json';
import { colorsOf, theme } from '@/theme';
import { themes } from '@/theme/themes';

const ids = Object.keys(themes) as (keyof typeof themes)[];
const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p) as [number, number]; return (x + 0.05) / (y + 0.05); };

test('the app uses the theme the website uses', () => expect(theme).toBe(chosen.theme));

test('the colours are the website’s. If this fails, run: npm run assets -w @simrayu/mobile', () => {
  const css = readFileSync(path.join(__dirname, '../../web/app/themes.css'), 'utf8'), full = (v: string) => (v.length === 4 ? v.replace(/[0-9a-f]/g, '$&$&') : v);
  let checked = 0;
  for (const [, who, body] of css.matchAll(/((?:\[data-theme="\w"\](?:, )?)+) \{([^}]*)\}/g)) for (const [, id] of who!.matchAll(/"(\w)"/g)) for (const [, kind, name, value] of body!.matchAll(/--(color|scene)-([\w-]+): (#[0-9a-f]+);/g)) {
    const t = themes[id as keyof typeof themes], key = name!.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
    if (kind === 'color' && key.startsWith('shape')) continue; // the app has no loose shapes
    expect([id, key, (t[kind as 'color' | 'scene'] as Record<string, string>)[key]]).toEqual([id, key, full(value!)]); checked++;
  }
  expect(checked).toBeGreaterThan(200);
});

test.each(ids)('words can be read in theme %s', (id) => {
  const c = colorsOf(id);
  const pairs = { 'text, page': [c.text, c.mist], 'text, panel': [c.text, c.panel], 'heading, page': [c.pine, c.mist], 'quiet, page': [c.quiet, c.mist], 'quiet, white': [c.quiet, c.white], 'quiet, panel': [c.quiet, c.panel], 'link, page': [c.forest, c.mist], 'link, panel': [c.forest, c.panel], 'link, chosen': [c.forest, c.mint], 'main button': [c.white, c.forest], 'second button': [c.pine, c.mint], 'second button, pressed': [c.pine, c.mintDown], 'button on dark': [c.onBuy, c.buy], 'button on dark, pressed': [c.onBuy, c.buyDown], 'quiet on dark': [c.haze, c.pine], 'accent on dark': [c.lime, c.pine], 'accent banner': [c.pine, c.lime], good: [c.onGoodSoft, c.goodSoft] } as const;
  expect(Object.entries(pairs).filter(([, [a, b]]) => contrast(a, b) < 4.5).map(([n, [a, b]]) => `${n}: ${contrast(a, b).toFixed(2)}`)).toEqual([]);
});
