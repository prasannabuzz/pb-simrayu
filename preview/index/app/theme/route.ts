import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

// Reads and changes the colour theme of the website and the mobile app, which is a file in this repository. It works only on the computer that runs the preview.
export const dynamic = 'force-dynamic';
const root = path.join(process.cwd(), '../..'), file = path.join(root, 'apps/web/theme.json');
const read = async (): Promise<string> => JSON.parse(await readFile(file, 'utf8')).theme;

export const GET = async () => Response.json({ theme: await read() });

export async function POST(request: Request) {
  // Other computers and other websites may not change files here.
  const host = request.headers.get('host') ?? '';
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) || request.headers.get('origin') !== `http://${host}`) return Response.json({ error: 'Open the preview on the computer that runs it to change the website.' }, { status: 403 });
  const theme = (await request.json().catch(() => null))?.theme;
  if (typeof theme !== 'string' || !/^[j-r]$/.test(theme)) return Response.json({ error: 'Only Concepts J to R can be used on the website.' }, { status: 400 });
  const before = await readFile(file, 'utf8');
  try {
    await writeFile(file, `{ "theme": "${theme}" }\n`);
    await promisify(execFile)(process.execPath, [path.join(root, 'scripts/sync-brand.mjs')]); // the logo belongs to the theme
  } catch (e) {
    await writeFile(file, before);
    console.error(e);
    return Response.json({ error: 'The website could not be changed. The reason is in the window where the preview runs.' }, { status: 500 });
  }
  return Response.json({ theme });
}
