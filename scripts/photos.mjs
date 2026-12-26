// Makes the two sizes of each Concept D photo. Usage: node scripts/photos.mjs <folder with <code>.jpg files>
import { mkdirSync, statSync } from 'node:fs';
import sharp from 'sharp';
import { photos } from '../preview/web/concept-d/lib/photos.ts';
const from = process.argv[2], out = new URL('../preview/web/concept-d/public/photos/', import.meta.url).pathname.replaceAll('%20', ' ');
if (!from) throw new Error('Give the folder that holds the original photos.');
mkdirSync(out, { recursive: true });
let kb = 0;
await Promise.all(Object.keys(photos).flatMap((c) => [['l', 1000, 1389, 72], ['s', 400, 556, 68]].map(async ([s, width, height, quality]) => { const f = `${out}${c}-${s}.webp`; await sharp(`${from}/${c}.jpg`).rotate().resize({ width, height, fit: 'cover' }).webp({ quality }).toFile(f); kb += statSync(f).size / 1024; })));
console.log(`${Object.keys(photos).length} photos, ${Math.round(kb)} KB in total`);
