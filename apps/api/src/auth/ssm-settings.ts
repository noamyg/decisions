import { envCredentials, signV4, type AwsCredentials } from './sigv4.js';

export class SsmError extends Error {}

/** Only names like GITHUB_CLIENT_SECRET become settings; anything else under the prefix is ignored. */
const NAME = /^[A-Z][A-Z0-9_]*$/;

/**
 * Reads every SecureString under the installation's SSM prefix (D-039, D-041), for example
 * `/sdlc-experts/lens/GITHUB_CLIENT_SECRET`, and returns them by their last path segment.
 * Plain HTTPS with SigV4: no AWS SDK (D-004). Values are secrets: never log, return or serialise them (D-006).
 */
export async function readSsmSettings(o: {
  prefix: string;
  region: string;
  credentials?: AwsCredentials | null;
  fetch?: typeof fetch;
}): Promise<Record<string, string>> {
  const credentials = o.credentials === undefined ? envCredentials() : o.credentials;
  if (!credentials) throw new SsmError('No AWS credentials to read the SSM settings');
  const f = o.fetch ?? ((...a) => fetch(...a));
  const url = new URL(`https://ssm.${o.region}.amazonaws.com/`);
  const path = o.prefix.replace(/\/+$/, '');
  const out: Record<string, string> = {};
  let next: string | undefined;
  do {
    const body = JSON.stringify({ Path: path, WithDecryption: true, Recursive: false, ...(next ? { NextToken: next } : {}) });
    const headers = signV4({
      method: 'POST',
      url,
      region: o.region,
      service: 'ssm',
      headers: { 'content-type': 'application/x-amz-json-1.1', 'x-amz-target': 'AmazonSSM.GetParametersByPath' },
      body,
      credentials,
    });
    delete headers.host; // fetch sets it
    const res = await f(url, { method: 'POST', headers, body });
    const text = await res.text();
    if (!res.ok) {
      // AWS names the error type; the message may echo request details, so only the type is kept.
      const type = (JSON.parse(text || '{}') as { __type?: string }).__type?.split('#').pop() ?? `HTTP ${res.status}`;
      throw new SsmError(`SSM GetParametersByPath failed: ${type}`);
    }
    const page = JSON.parse(text || '{}') as { Parameters?: { Name: string; Value: string }[]; NextToken?: string };
    for (const p of page.Parameters ?? []) {
      const name = p.Name.split('/').pop() ?? '';
      if (NAME.test(name)) out[name] = p.Value;
    }
    next = page.NextToken;
  } while (next);
  return out;
}

/** Copies settings into the environment; a variable that is already set wins, as with the .env files. */
export function applySettings(settings: Record<string, string>, env: NodeJS.ProcessEnv = process.env): void {
  for (const [k, v] of Object.entries(settings)) if (env[k] === undefined) env[k] = v;
}
