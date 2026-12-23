import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { apiDocument, createApi } from './app.ts';
import { loadConfig } from './config.ts';

// Writes openapi.json, which the frontends will generate their client from.
const app = await createApi(loadConfig());
await app.init();
writeFileSync(new URL('../openapi.json', import.meta.url), `${JSON.stringify(apiDocument(app), null, 1)}\n`);
await app.close();
