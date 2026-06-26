import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';

const serverRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const repoRoot = resolve(serverRoot, '../..');

function unique(paths: string[]): string[] {
  return Array.from(new Set(paths));
}

export function getNodeEnv(): string {
  return process.env.NODE_ENV || 'development';
}

export function getEnvFileCandidates(nodeEnv = getNodeEnv()): string[] {
  return unique([
    resolve(repoRoot, `.env.${nodeEnv}`),
    resolve(serverRoot, `.env.${nodeEnv}`),
    resolve(repoRoot, '.env'),
    resolve(serverRoot, '.env'),
  ]);
}

export function loadServerEnv(nodeEnv = getNodeEnv()): string[] {
  const loaded: string[] = [];
  for (const envPath of getEnvFileCandidates(nodeEnv)) {
    if (!existsSync(envPath)) continue;
    loadDotenv({ path: envPath, override: false });
    loaded.push(envPath);
  }
  return loaded;
}
