import 'reflect-metadata';
import { SwaggerModule } from '@nestjs/swagger';
import { apiDocument, createApi } from './app.ts';
import { log } from './common/context.ts';
import { loadConfig } from './config.ts';

const config = loadConfig();
const app = await createApi(config);
if (config.local) SwaggerModule.setup('docs', app, apiDocument(app));
await app.listen(config.port, config.local ? '127.0.0.1' : '0.0.0.0');
log.info({ port: config.port, environment: config.env }, 'API started');
