import { applySettings, readSsmSettings, SsmError } from './ssm-settings.js';

const credentials = { accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'made-up' };

/** A made-up SSM that answers GetParametersByPath from a list, two parameters a page. */
function fakeSsm(params: { Name: string; Value: string }[]) {
  const calls: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  const f = (async (url: URL, init: RequestInit) => {
    const body = JSON.parse(init.body as string) as { Path: string; NextToken?: string };
    calls.push({ url: url.toString(), headers: init.headers as Record<string, string>, body });
    const under = params.filter((p) => p.Name.startsWith(`${body.Path}/`) && !p.Name.slice(body.Path.length + 1).includes('/'));
    const start = Number(body.NextToken ?? 0);
    const page = under.slice(start, start + 2);
    const next = start + 2 < under.length ? String(start + 2) : undefined;
    return new Response(JSON.stringify({ Parameters: page, ...(next ? { NextToken: next } : {}) }), { status: 200 });
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe('readSsmSettings', () => {
  it('reads every parameter under the prefix, page by page, by its last path segment', async () => {
    const { f, calls } = fakeSsm([
      { Name: '/acme/lens/GITHUB_CLIENT_SECRET', Value: 'made-up-1' },
      { Name: '/acme/lens/SESSION_SECRET', Value: 'made-up-2' },
      { Name: '/acme/lens/GITHUB_PRIVATE_KEY', Value: 'made-up-3' },
      { Name: '/acme/other/SESSION_SECRET', Value: 'not-ours' },
    ]);
    const out = await readSsmSettings({ prefix: '/acme/lens/', region: 'eu-north-1', credentials, fetch: f });
    expect(out).toEqual({ GITHUB_CLIENT_SECRET: 'made-up-1', SESSION_SECRET: 'made-up-2', GITHUB_PRIVATE_KEY: 'made-up-3' });
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe('https://ssm.eu-north-1.amazonaws.com/');
    expect(calls[0].headers['x-amz-target']).toBe('AmazonSSM.GetParametersByPath');
    expect(calls[0].headers.authorization).toContain('/eu-north-1/ssm/aws4_request');
    expect(calls[0].body).toMatchObject({ Path: '/acme/lens', WithDecryption: true, Recursive: false });
    expect(calls[1].body.NextToken).toBe('2');
  });

  it('ignores names that are not settings', async () => {
    const { f } = fakeSsm([
      { Name: '/acme/lens/lower-case', Value: 'x' },
      { Name: '/acme/lens/OK_NAME', Value: 'y' },
    ]);
    expect(await readSsmSettings({ prefix: '/acme/lens', region: 'eu-north-1', credentials, fetch: f })).toEqual({ OK_NAME: 'y' });
  });

  it('fails without credentials, and keeps only the error type from AWS', async () => {
    await expect(readSsmSettings({ prefix: '/p', region: 'eu-north-1', credentials: null })).rejects.toThrow(SsmError);
    const denied = (async () =>
      new Response(JSON.stringify({ __type: 'com.amazon#AccessDeniedException', message: 'arn:aws:iam::123:role/x is not allowed' }), {
        status: 400,
      })) as unknown as typeof fetch;
    await expect(readSsmSettings({ prefix: '/p', region: 'eu-north-1', credentials, fetch: denied })).rejects.toThrow(
      /^SSM GetParametersByPath failed: AccessDeniedException$/,
    );
  });
});

describe('applySettings', () => {
  it('fills the environment, and a variable that is already set wins', () => {
    const env: NodeJS.ProcessEnv = { SESSION_SECRET: 'from-env' };
    applySettings({ SESSION_SECRET: 'from-ssm', GITHUB_CLIENT_SECRET: 'from-ssm' }, env);
    expect(env).toEqual({ SESSION_SECRET: 'from-env', GITHUB_CLIENT_SECRET: 'from-ssm' });
  });
});
