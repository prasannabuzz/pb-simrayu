import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.ts';
import { requestContext } from './common/context.ts';
import { answerSchemas } from './common/zod.ts';
import type { Config } from './config.ts';

/** Without https on a computer, Safari follows "always use https" even for localhost, and the test payment page could not send anyone back. */
export const headerRules = (local: boolean) => (local ? { contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } } : {});

export async function createApi(config: Config) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.with(config), { rawBody: true, logger: ['error', 'warn'] });
  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');
  app.use(requestContext, helmet(headerRules(config.local)), cookieParser());
  app.enableCors({ origin: Object.values(config.origins), credentials: true, allowedHeaders: ['content-type', 'x-csrf-token', 'x-order-token', 'idempotency-key'], exposedHeaders: ['x-request-id', 'retry-after'] });
  app.setGlobalPrefix('v1');
  app.enableShutdownHooks();
  return app;
}
export function apiDocument(app: NestExpressApplication) {
  const info = new DocumentBuilder().setTitle('SIMrayu API').setVersion('0.5.0').setDescription('Amounts are whole numbers of paisa or cents. Browsers sign in with cookies and send x-csrf-token with every change. The app sends `x-client: app`, gets a token when it signs in, and sends it as `Authorization: Bearer`. Every error looks like `{ error: { code, message, fields, requestId } }`: `code` never changes, and `message` can be shown as it is.').addBearerAuth();
  const doc = SwaggerModule.createDocument(app, info.build());
  return { ...doc, components: { ...doc.components, schemas: { ...doc.components?.schemas, ...(answerSchemas() as object) } } };
}
