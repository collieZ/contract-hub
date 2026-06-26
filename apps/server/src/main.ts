import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { loadServerEnv } from './config/env.js';
import { AppModule } from './modules/app.module.js';

loadServerEnv();

const port = Number(process.env.PORT ?? 3301);

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: true });
  await app.listen(port);
  console.log(`Dev Contract Hub API listening on http://localhost:${port}`);
}

void bootstrap();
