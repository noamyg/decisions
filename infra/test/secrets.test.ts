import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { pickSecrets, SecretsError } from '../lib/secrets.ts';

/** Made-up values: none of them is a real secret. */
const PEM = '-----BEGIN RSA PRIVATE KEY-----\nmade-up\n-----END RSA PRIVATE KEY-----\n';
const apiDir = resolve('/acme/apps/api');
const files: Record<string, string> = { [resolve(apiDir, 'keys/app.pem')]: PEM };
const readFile = (p: string) => {
  if (!(p in files)) throw new Error(`no file ${p}`);
  return files[p];
};
const env = { GITHUB_CLIENT_SECRET: 'made-up-client-secret', GITHUB_PRIVATE_KEY_PATH: 'keys/app.pem', SESSION_SECRET: 'dev-only' };
const names = (s: { name: string }[]) => s.map((x) => x.name);

describe('pickSecrets', () => {
  it('reads the client secret and the private key file, relative to apps/api', () => {
    const s = pickSecrets(env, apiDir, readFile, new Set());
    assert.equal(s.find((x) => x.name === 'GITHUB_CLIENT_SECRET')?.value, 'made-up-client-secret');
    assert.equal(s.find((x) => x.name === 'GITHUB_PRIVATE_KEY')?.value, PEM);
  });

  it('makes a new session secret for production, never the developer one', () => {
    const s = pickSecrets(env, apiDir, readFile, new Set()).find((x) => x.name === 'SESSION_SECRET');
    assert.ok(s);
    assert.notEqual(s.value, 'dev-only');
    assert.ok(s.value.length >= 32);
  });

  it('keeps the session secret SSM already holds, so a re-run signs nobody out', () => {
    assert.deepEqual(names(pickSecrets(env, apiDir, readFile, new Set(['SESSION_SECRET']))), ['GITHUB_CLIENT_SECRET', 'GITHUB_PRIVATE_KEY']);
  });

  it('includes the Anthropic key only when there is one', () => {
    assert.ok(!names(pickSecrets(env, apiDir, readFile, new Set())).includes('ANTHROPIC_API_KEY'));
    assert.ok(names(pickSecrets({ ...env, ANTHROPIC_API_KEY: 'made-up' }, apiDir, readFile, new Set())).includes('ANTHROPIC_API_KEY'));
  });

  it('prefers an inline GITHUB_PRIVATE_KEY over the file', () => {
    const s = pickSecrets({ ...env, GITHUB_PRIVATE_KEY: `${PEM}inline` }, apiDir, readFile, new Set());
    assert.equal(s.find((x) => x.name === 'GITHUB_PRIVATE_KEY')?.value, `${PEM}inline`);
  });

  it('refuses when a required secret is missing or the key is not a PEM key', () => {
    assert.throws(() => pickSecrets({ ...env, GITHUB_CLIENT_SECRET: '' }, apiDir, readFile, new Set()), SecretsError);
    assert.throws(() => pickSecrets({ GITHUB_CLIENT_SECRET: 'x' }, apiDir, readFile, new Set()), SecretsError);
    assert.throws(() => pickSecrets({ ...env, GITHUB_PRIVATE_KEY: 'not a key' }, apiDir, readFile, new Set()), SecretsError);
  });
});
