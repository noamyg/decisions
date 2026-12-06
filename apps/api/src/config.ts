import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** apps/api, whether running from src (ts) or dist (js). */
const API_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Loads apps/api/.env.local then .env (both git-ignored). Real environment variables win. */
for (const file of ['.env.local', '.env']) {
  const path = resolve(API_DIR, file);
  if (existsSync(path)) {
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
    }
  }
}

function optional(name: string): string | undefined {
  const v = process.env[name];
  return v && v.length ? v : undefined;
}

function required(name: string): string {
  const v = optional(name);
  if (!v) throw new Error(`Missing ${name} in apps/api/.env.local (see .env.example)`);
  return v;
}

const keyPath = optional('GITHUB_PRIVATE_KEY_PATH');

export const config = {
  port: Number(optional('PORT') ?? 3000),
  githubToken: required('GITHUB_TOKEN'),
  owner: required('GITHUB_OWNER'),
  app:
    optional('GITHUB_APP_ID') && keyPath
      ? {
          id: optional('GITHUB_APP_ID')!,
          slug: optional('GITHUB_APP_SLUG') ?? '',
          privateKey: readFileSync(resolve(API_DIR, keyPath), 'utf8'),
        }
      : undefined,
  corsOrigins: (optional('FRONTEND_ORIGINS') ?? 'http://localhost:4200,https://decisions.sdlc-experts.com')
    .split(',')
    .map((s) => s.trim()),
  llm: {
    /** Read only by analysis/claude-client.ts. Never log, return or serialise it (D-006). */
    anthropicKey: optional('ANTHROPIC_API_KEY'),
    /** Read only by analysis/openai-client.ts. Never log, return or serialise it (D-006). */
    openaiKey: optional('OPENAI_API_KEY'),
    openaiBaseUrl: optional('OPENAI_BASE_URL') ?? 'https://api.openai.com/v1',
    openaiModel: optional('OPENAI_MODEL') ?? 'gpt-5-mini',
  },
};
export type AppConfig = typeof config;
