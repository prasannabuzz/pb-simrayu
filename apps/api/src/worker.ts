import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.ts';
import { loadConfig } from './config.ts';
import { JobRunner } from './jobs/runner.ts';

// Same code as the API without its web server. It runs background jobs and schedules.
const app = await NestFactory.createApplicationContext(AppModule.with(loadConfig()), { logger: ['error', 'warn'] });
app.enableShutdownHooks();
await app.get(JobRunner).start();
