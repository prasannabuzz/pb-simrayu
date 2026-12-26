// Draws Concept H's mountain picture from numbers: an imagined Himalayan ridge above the clouds, in the brand's greens. No photo is used.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
const W = 2400, H = 1500, seed = Number(process.argv[2] ?? 31), out = process.argv[3] ?? fileURLToPath(new URL('../preview/web/concept-h/public/mountains.webp', import.meta.url));
const hash = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 144269); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, y, n) => { let s = 0, a = 0.5; for (let k = 0; k < n; k++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= 0.5; } return s; };
const ridged = (x, y, n) => { let s = 0, a = 0.55, w = 1; for (let k = 0; k < n; k++) { const r = 1 - Math.abs(2 * noise(x, y) - 1), v = r * r * w; s += a * v; w = Math.min(1, 0.35 + v * 1.3); const t = x * 1.62 - y * 1.18; y = x * 1.18 + y * 1.62 + 5; x = t + 11; a *= 0.46; } return s; };
// x runs across, z away from the viewer. Low in the middle, so the page title has clear sky.
const height = (x, z, n) => { const side = Math.min(1, Math.abs(x) / (z * 0.42)), rise = Math.max(0, Math.min(1, (z - 5) / 5)); return rise * (0.25 + 0.95 * Math.pow(side, 1.15)) * 3.3 * ridged(x * 0.24 + 40, z * 0.24, n); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const skyTop = [158, 214, 200], skyLow = [255, 243, 219], sun = [255, 246, 226], shade = [112, 160, 152], rockLit = [150, 146, 118], rockDark = [26, 66, 54], haze = [235, 240, 226];
const px = Buffer.alloc(W * H * 3), horizon = H * 0.60, focal = W * 0.95, eye = 1.55;
const sky = (y) => mix(skyTop, skyLow, smooth(0, horizon, y));
for (let c = 0; c < W; c++) {
  let top = H; const dx = (c - W / 2) / focal;
  for (let z = 5; z < 24 && top > 0; z *= 1.0007) {
    const x = dx * z, h = height(x, z, 10), y = Math.floor(horizon - ((h - eye) / z) * focal); if (y >= top) continue;
    const e = 0.006 * z / 6, nx = (height(x - e, z, 9) - height(x + e, z, 9)) / (2 * e), nz = (height(x, z - e, 9) - height(x, z + e, 9)) / (2 * e), len = Math.hypot(nx, 1, nz);
    const light = clamp((nx * -0.62 + 0.56 + nz * 0.35) / len), steep = 1 / len, snow = smooth(0.34, 0.50, steep + (h - 1.3) * 0.10 + (noise(x * 9, z * 9) - 0.5) * 0.16);
    let col = mix(mix(rockDark, rockLit, light), mix(shade, sun, smooth(0.25, 0.75, light)), snow);
    col = mix(col, haze, clamp((z - 7) / 22) * 0.75);
    const mist = smooth(1.35, 0.55, h + (fbm(x * 0.9, z * 0.9, 4) - 0.5) * 1.1); col = mix(col, [250, 254, 251], mist);
    for (let r = Math.max(0, y); r < top; r++) { const i = (r * W + c) * 3; px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; } top = Math.max(0, y);
  }
  for (let r = 0; r < top; r++) { const s = sky(r), wisp = smooth(0.52, 0.75, fbm(c / 520 + 3, r / 90, 5)) * 0.55; const v = mix(s, [255, 255, 255], wisp), i = (r * W + c) * 3; px[i] = v[0]; px[i + 1] = v[1]; px[i + 2] = v[2]; }
  // The sea of clouds in front.
  for (let r = Math.floor(H * 0.55); r < H; r++) { const d = (r - H * 0.55) / (H * 0.45), n = fbm(c / (150 + 380 * d) + 9, r / (34 + 90 * d), 6), a = smooth(0.36, 0.60, n + d * 0.75 - 0.30), i = (r * W + c) * 3, lit = mix([188, 224, 206], [255, 255, 253], smooth(0.32, 0.68, fbm(c / (150 + 380 * d) + 9.05, (r + 14) / (34 + 90 * d), 6) * 1.05)); for (let k = 0; k < 3; k++) px[i + k] = px[i + k] + (lit[k] - px[i + k]) * a; }
}
await sharp(px, { raw: { width: W, height: H, channels: 3 } }).blur(0.6).webp({ quality: 80 }).toFile(out);
console.log('Saved', out);
