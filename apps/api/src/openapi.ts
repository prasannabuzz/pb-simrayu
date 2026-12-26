import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { apiDocument, createApi } from './app.ts';
import { answerSchemas } from './common/zod.ts';
import { loadConfig } from './config.ts';

interface Shape { $ref?: string; type?: string; nullable?: boolean; enum?: (string | null)[]; const?: string; anyOf?: Shape[]; oneOf?: Shape[]; allOf?: Shape[]; items?: Shape; properties?: Record<string, Shape>; required?: string[]; additionalProperties?: Shape; description?: string }
/** The same shape as TypeScript. Anything it does not know stops the script, so nothing is guessed. */
function ts(s: Shape): string {
  const one = (): string => {
    if (s.$ref) return s.$ref.split('/').pop()!;
    if (s.enum) return s.enum.filter((v) => v !== null).map((v) => `'${v}'`).join(' | ');
    const any = s.anyOf ?? s.oneOf;
    if (any) return any.map(ts).join(' | ');
    if (s.allOf?.length === 1) return ts(s.allOf[0]!);
    if (s.type === 'array') { const t = ts(s.items!); return `${/[|]/.test(t.replace(/\{.*\}/s, '')) ? `(${t})` : t}[]`; }
    if (s.type === 'object' && s.properties) return `{ ${Object.entries(s.properties).map(([k, v]) => `${k}${s.required?.includes(k) ? '' : '?'}: ${ts(v)}`).join('; ')} }`;
    if (s.type === 'object' && s.additionalProperties) return `Record<string, ${ts(s.additionalProperties)}>`;
    if (s.type === 'integer' || s.type === 'number') return 'number';
    if (s.type === 'string' || s.type === 'boolean') return s.type;
    if (s.type === 'null') return 'null';
    throw new Error(`No TypeScript for ${JSON.stringify(s)}`);
  };
  return s.nullable ? `${one()} | null` : one();
}

// Writes openapi.json, and the same answers as types that the website and the app share.
const app = await createApi(loadConfig());
await app.init();
writeFileSync(new URL('../openapi.json', import.meta.url), `${JSON.stringify(apiDocument(app), null, 1)}\n`);
const types = Object.entries(answerSchemas() as Record<string, Shape>).map(([name, s]) => `${s.description ? `/** ${s.description} */\n` : ''}export type ${name} = ${ts(s)};`);
writeFileSync(new URL('../../../packages/shop/src/api.ts', import.meta.url), `// Written by \`npm run docs -w @simrayu/api\` from apps/api/src/answers.ts. Do not edit it here.\n// Money is a whole number of paisa or cents. Dates are ISO text.\n${types.join('\n')}\n`);
await app.close();
