import { existsSync, readFileSync } from 'node:fs';

/**
 * One installation's settings (D-041). Nothing here is a secret: secrets go straight into SSM under
 * `ssmPrefix` (the README says how), and the API reads them at cold start. The values live in the
 * installer's git-ignored infra/.env (or the environment, which wins), never in the repo.
 */
export interface Settings {
  /** The AWS account and region of the stack and its table. */
  account: string;
  region: string;
  /** Names the stack, the table and the other resources; for example `sdlc-lens`. */
  name: string;
  /** Where people open Lens, for example `lens.example.com`. CloudFront serves / and /api there (D-043). */
  domain: string;
  /** An ACM certificate for `domain` in us-east-1, as CloudFront requires. */
  certificateArn: string;
  /** SSM Parameter Store path holding the secrets, for example `/acme/lens`. */
  ssmPrefix: string;
  /** The CDK bootstrap qualifier of this installation (at most 10 letters or digits). */
  qualifier: string;
  /** A managed policy name every role the stack creates carries, or none. */
  permissionsBoundary?: string;
  /** The `app` tag on every resource. */
  tag: string;
  /** GitHub logins or organizations that may sign in; empty lets in anyone the App lets in. */
  allowedUsers: string;
  githubAppId: string;
  githubAppSlug: string;
  githubClientId: string;
  /** Read and write capacity units of the table, inside DynamoDB's always-free allowance (D-042). */
  tableCapacity: number;
  /** Version of the AWS Lambda Web Adapter layer (D-039). */
  adapterLayerVersion: number;
}

/** Reads KEY=value lines; a variable already in `env` wins. */
export function readEnvFile(path: string, env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const out = { ...env };
  if (!existsSync(path)) return out;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && out[m[1]] === undefined) out[m[1]] = m[2];
  }
  return out;
}

export class SettingsError extends Error {}

export function loadSettings(env: NodeJS.ProcessEnv): Settings {
  const missing: string[] = [];
  const get = (key: string, fallback?: string) => {
    const v = env[key]?.trim();
    if (v) return v;
    if (fallback === undefined) missing.push(key);
    return fallback ?? '';
  };
  const s: Settings = {
    account: get('LENS_ACCOUNT'),
    region: get('LENS_REGION'),
    name: get('LENS_NAME'),
    domain: get('LENS_DOMAIN'),
    certificateArn: get('LENS_CERTIFICATE_ARN'),
    ssmPrefix: get('LENS_SSM_PREFIX').replace(/\/+$/, ''),
    qualifier: get('LENS_QUALIFIER'),
    permissionsBoundary: get('LENS_PERMISSIONS_BOUNDARY', '') || undefined,
    tag: get('LENS_TAG', 'lens'),
    allowedUsers: get('LENS_ALLOWED_USERS', ''),
    githubAppId: get('GITHUB_APP_ID'),
    githubAppSlug: get('GITHUB_APP_SLUG'),
    githubClientId: get('GITHUB_CLIENT_ID'),
    tableCapacity: Number(get('LENS_TABLE_CAPACITY', '5')),
    adapterLayerVersion: Number(get('LENS_ADAPTER_LAYER_VERSION', '27')),
  };
  if (missing.length) throw new SettingsError(`Missing settings in infra/.env: ${missing.join(', ')} (see infra/.env.example)`);
  const problems: string[] = [];
  if (!/^\d{12}$/.test(s.account)) problems.push('LENS_ACCOUNT must be a 12-digit AWS account ID');
  if (!/^[a-z]{2}(-[a-z]+)+-\d$/.test(s.region)) problems.push('LENS_REGION must be an AWS region, such as eu-north-1');
  if (!/^[a-z][a-z0-9-]{1,30}$/.test(s.name)) problems.push('LENS_NAME must be lower-case letters, digits and dashes');
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(s.domain)) problems.push('LENS_DOMAIN must be a host name, such as lens.example.com');
  if (!/^arn:aws:acm:us-east-1:\d{12}:certificate\/[\w-]+$/.test(s.certificateArn))
    problems.push('LENS_CERTIFICATE_ARN must be an ACM certificate in us-east-1 (CloudFront requires it)');
  if (!/^(\/[\w.-]+)+$/.test(s.ssmPrefix)) problems.push('LENS_SSM_PREFIX must be an SSM path, such as /acme/lens');
  if (!/^[a-z0-9]{1,10}$/.test(s.qualifier)) problems.push('LENS_QUALIFIER must be at most 10 lower-case letters or digits');
  if (!/^\d+$/.test(s.githubAppId)) problems.push('GITHUB_APP_ID must be a number');
  if (!Number.isInteger(s.tableCapacity) || s.tableCapacity < 1) problems.push('LENS_TABLE_CAPACITY must be a whole number of at least 1');
  if (!Number.isInteger(s.adapterLayerVersion) || s.adapterLayerVersion < 1) problems.push('LENS_ADAPTER_LAYER_VERSION must be a whole number');
  if (problems.length) throw new SettingsError(problems.join('; '));
  return s;
}
