import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.ts';
import { requestContext } from './common/context.ts';
import type { Config } from './config.ts';

export async function createApi(config: Config) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.with(config), { rawBody: true, logger: ['error', 'warn'] });
  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');
  app.use(requestContext, helmet(), cookieParser());
  app.enableCors({ origin: Object.values(config.origins), credentials: true, allowedHeaders: ['content-type', 'x-csrf-token', 'x-order-token', 'idempotency-key'], exposedHeaders: ['x-request-id', 'retry-after'] });
  app.setGlobalPrefix('v1');
  app.enableShutdownHooks();
  return app;
}
export function apiDocument(app: NestExpressApplication) {
  const info = new DocumentBuilder().setTitle('SIMrayu API').setVersion('0.3.0').setDescription('Amounts are whole numbers of paisa or cents. Browsers sign in with cookies and send x-csrf-token with every change.');
  return SwaggerModule.createDocument(app, info.build());
}
