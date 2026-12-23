import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.ts';
import { loadConfig } from './config.ts';
import { seed } from './seed-data.ts';

const config = loadConfig();
if (!config.local) throw new Error('The seed holds sample data and known passwords. It only runs when APP_ENV is local or test.');
const app = await NestFactory.createApplicationContext(AppModule.with(config), { logger: ['error', 'warn'] });
await seed(app);
await app.close();
