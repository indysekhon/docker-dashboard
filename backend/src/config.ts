import dotenv from 'dotenv';
import { AppConfig } from './types';

dotenv.config();

function requireEnv(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function parseIntEnv(key: string, fallback: number): number {
  const raw = process.env[key];
  if (raw === undefined || raw === '') return fallback;
  const parsed = parseInt(raw, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid integer for env var ${key}: ${raw}`);
  }
  return parsed;
}

export const config: AppConfig = {
  port: parseIntEnv('PORT', 3001),
  db: {
    host: requireEnv('DB_HOST', 'localhost'),
    port: parseIntEnv('DB_PORT', 5432),
    name: requireEnv('DB_NAME', 'monitoring'),
    user: requireEnv('DB_USER', 'monitoring'),
    password: requireEnv('DB_PASSWORD', 'monitoring'),
    // RDS enforces SSL by default; local Postgres in docker-compose doesn't have it.
    ssl: (process.env.DB_SSL ?? 'false').toLowerCase() === 'true',
  },
  collectionIntervalMs: parseIntEnv('COLLECTION_INTERVAL_MS', 5000),
  historyLimit: parseIntEnv('HISTORY_LIMIT', 60),
};
