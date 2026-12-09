// Which of the API's local settings become the installation's SSM secrets (D-052, D-006).
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';

export interface Secret {
  name: string;
  value: string;
}

export class SecretsError extends Error {}

/**
 * The secrets for SSM, from the API's env files (apps/api/.env.local, then .env).
 * GITHUB_PRIVATE_KEY is the key itself, read from GITHUB_PRIVATE_KEY_PATH (relative to apps/api)
 * when it isn't set inline. SESSION_SECRET is never taken from a developer's file: production
 * gets its own, made here, unless SSM already holds one (re-running must not sign everyone out).
 * ANTHROPIC_API_KEY is optional.
 */
export function pickSecrets(
  apiEnv: Record<string, string | undefined>,
  apiDir: string,
  readFile: (path: string) => string,
  existing: ReadonlySet<string>,
): Secret[] {
  const value = (name: string) => (apiEnv[name] ? apiEnv[name] : undefined);
  const out: Secret[] = [];

  const clientSecret = value('GITHUB_CLIENT_SECRET');
  if (!clientSecret) throw new SecretsError('Missing GITHUB_CLIENT_SECRET in apps/api/.env');
  out.push({ name: 'GITHUB_CLIENT_SECRET', value: clientSecret });

  const keyPath = value('GITHUB_PRIVATE_KEY_PATH');
  const privateKey = value('GITHUB_PRIVATE_KEY') ?? (keyPath ? readFile(resolve(apiDir, keyPath)) : undefined);
  if (!privateKey) throw new SecretsError('Missing GITHUB_PRIVATE_KEY_PATH (or GITHUB_PRIVATE_KEY) in apps/api/.env');
  if (!privateKey.includes('PRIVATE KEY')) throw new SecretsError('The GitHub App private key file is not a PEM private key');
  out.push({ name: 'GITHUB_PRIVATE_KEY', value: privateKey });

  if (!existing.has('SESSION_SECRET')) out.push({ name: 'SESSION_SECRET', value: randomBytes(48).toString('base64') });

  const anthropic = value('ANTHROPIC_API_KEY');
  if (anthropic) out.push({ name: 'ANTHROPIC_API_KEY', value: anthropic });
  return out;
}
