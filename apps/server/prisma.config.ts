import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'prisma/config';

const nodeEnv = process.env.NODE_ENV || 'development';

for (const envPath of [
  resolve(process.cwd(), `.env.${nodeEnv}`),
  resolve(process.cwd(), '../../', `.env.${nodeEnv}`),
  resolve(process.cwd(), '.env'),
  resolve(process.cwd(), '../../.env'),
]) {
  if (existsSync(envPath)) {
    loadEnv({ path: envPath, override: false });
  }
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url:
      process.env.DATABASE_URL ??
      'postgresql://contract_hub:contract_hub_dev@localhost:15432/contract_hub?schema=public',
  },
});
