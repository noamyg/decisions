// Copies the API's secrets from apps/api/.env.local and .env into SSM SecureStrings under
// LENS_SSM_PREFIX (infra/.env), without printing them (D-006). Each value goes to the AWS CLI in a
// private temporary file, never on a command line, and the file is deleted straight after.
// Prints only the parameter names. Safe to re-run.
//
//   aws login --profile <profile>
//   npm run secrets          (in infra/)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickSecrets, SecretsError } from '../lib/secrets.ts';
import { readEnvFile } from '../lib/settings.ts';

const infra = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const apiDir = resolve(infra, '../apps/api');

const settings = readEnvFile(resolve(infra, '.env'), process.env);
const prefix = settings.LENS_SSM_PREFIX?.replace(/\/+$/, '');
const region = settings.LENS_REGION;
const tag = settings.LENS_TAG || 'lens';
if (!prefix || !region) {
  console.error('Missing LENS_SSM_PREFIX or LENS_REGION in infra/.env (see infra/.env.example)');
  process.exit(1);
}
const base = ['--region', region, ...(settings.LENS_AWS_PROFILE ? ['--profile', settings.LENS_AWS_PROFILE] : [])];
const aws = (args: string[]) => execFileSync('aws', [...args, ...base], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// The API's own files, local first, as apps/api/src/config.ts reads them. Not process.env: a
// shell variable must not end up in production by accident.
let apiEnv = readEnvFile(resolve(apiDir, '.env.local'), {});
apiEnv = readEnvFile(resolve(apiDir, '.env'), apiEnv);

const existing = new Set<string>(
  JSON.parse(aws(['ssm', 'get-parameters-by-path', '--path', prefix, '--query', 'Parameters[].Name', '--output', 'json']))
    .map((n: string) => n.slice(n.lastIndexOf('/') + 1)),
);

let secrets;
try {
  secrets = pickSecrets(apiEnv, apiDir, (p) => readFileSync(p, 'utf8'), existing);
} catch (e) {
  if (e instanceof SecretsError) {
    console.error(e.message);
    process.exit(1);
  }
  throw e;
}

const work = mkdtempSync(join(tmpdir(), 'lens-secrets-'));
try {
  for (const { name, value } of secrets) {
    const file = join(work, 'parameter.json');
    const full = `${prefix}/${name}`;
    writeFileSync(file, JSON.stringify({ Name: full, Value: value, Type: 'SecureString', Overwrite: true }), { mode: 0o600 });
    try {
      aws(['ssm', 'put-parameter', '--cli-input-json', `file://${file.replaceAll('\\', '/')}`]);
    } finally {
      rmSync(file, { force: true });
    }
    aws(['ssm', 'add-tags-to-resource', '--resource-type', 'Parameter', '--resource-id', full, '--tags', `Key=app,Value=${tag}`]);
    console.log(`set   ${full}`);
  }
  if (existing.has('SESSION_SECRET')) console.log(`kept  ${prefix}/SESSION_SECRET`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
