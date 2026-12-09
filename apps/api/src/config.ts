// First, and here rather than only in main.ts: hosted-settings has a top-level await, and an ES
// module waits for it only if it imports it. A sibling import in main.ts would run this file while
// the SSM read is still pending (the first AWS deploy failed that way).
import './hosted-settings.js';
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

function list(name: string): string[] {
  return (optional(name) ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const keyPath = optional('GITHUB_PRIVATE_KEY_PATH');

/**
 * `env-token` (local only): Lens acts as GITHUB_TOKEN, with no sign-in. `github`: every /api route but
 * /api/auth/* needs a GitHub sign-in, and each request acts as that person (D-044, D-045).
 */
const auth = optional('LENS_AUTH') ?? 'env-token';
if (auth !== 'env-token' && auth !== 'github') throw new Error('LENS_AUTH must be env-token or github');
const github = auth === 'github';

/** Where sessions live (D-042): `memory` on one machine, `dynamodb` (Lens's table) when hosted. */
const store = optional('LENS_STORE') ?? 'memory';
if (store !== 'memory' && store !== 'dynamodb') throw new Error('LENS_STORE must be memory or dynamodb');

export const config = {
  auth: auth as 'env-token' | 'github',
  store:
    store === 'dynamodb'
      ? {
          kind: 'dynamodb' as const,
          table: required('LENS_TABLE'),
          region: optional('AWS_REGION') ?? required('AWS_DEFAULT_REGION'),
          endpoint: optional('DYNAMODB_ENDPOINT'),
        }
      : { kind: 'memory' as const },
  port: Number(optional('PORT') ?? 3000),
  /** The address the API listens on. env-token mode refuses anything but loopback (D-044). */
  host: optional('HOST') ?? '127.0.0.1',
  /** Never read in github mode: each request uses the signed-in person's token. */
  githubToken: github ? undefined : required('GITHUB_TOKEN'),
  /** The account Lens acts as in env-token mode. */
  owner: github ? undefined : required('GITHUB_OWNER'),
  signIn: github
    ? {
        clientId: required('GITHUB_CLIENT_ID'),
        /** Never log, return or serialise it (D-006). */
        clientSecret: required('GITHUB_CLIENT_SECRET'),
        /** Encrypts the tokens kept in sessions. Never log, return or serialise it (D-006). */
        sessionSecret: required('SESSION_SECRET'),
        /** Where people open Lens; /api is served on the same origin (D-043). */
        url: required('LENS_URL').replace(/\/+$/, ''),
        /** GitHub logins or organizations that may sign in; empty lets in anyone the App lets in. */
        allowed: list('LENS_ALLOWED_USERS').map((s) => s.toLowerCase()),
      }
    : undefined,
  app:
    optional('GITHUB_APP_ID') && (keyPath || optional('GITHUB_PRIVATE_KEY'))
      ? {
          id: optional('GITHUB_APP_ID')!,
          slug: optional('GITHUB_APP_SLUG') ?? '',
          /** The PEM itself when hosted (from SSM), or a file locally. Never log, return or serialise it (D-006). */
          privateKey: optional('GITHUB_PRIVATE_KEY') ?? readFileSync(resolve(API_DIR, keyPath!), 'utf8'),
        }
      : undefined,
  /** In Lambda, requests arrive from CloudFront through API Gateway, addressed to its execute-api host (D-043). */
  lambda: optional('AWS_LAMBDA_FUNCTION_NAME') ? { region: optional('AWS_REGION') ?? '' } : undefined,
  corsOrigins: (optional('FRONTEND_ORIGINS') ?? 'http://localhost:4200,https://lens.sdlc-experts.com')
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
