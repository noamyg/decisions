import { AuthService, readCookie, SESSION_COOKIE, SIGN_IN_COOKIE, type AuthSettings } from './auth.service.js';
import { authorizeUrl, isAllowed, safeNext } from './github-oauth.js';
import { isLoopback, startupProblem } from './mode.js';
import { pkceChallenge, Sealer } from './seal.js';
import { MemoryStore } from './store.js';

const settings: AuthSettings = {
  clientId: 'Iv1.test',
  clientSecret: 'made-up-client-secret',
  sessionSecret: 'a-made-up-session-secret-of-enough-length',
  url: 'http://localhost:4200',
  allowed: ['alice'],
};

describe('startupProblem (D-044: fail closed)', () => {
  it('lets env-token mode run only on this machine and never in Lambda', () => {
    expect(startupProblem({ auth: 'env-token', host: '127.0.0.1', lambda: false })).toBeNull();
    expect(startupProblem({ auth: 'env-token', host: 'localhost', lambda: false })).toBeNull();
    expect(startupProblem({ auth: 'env-token', host: '::1', lambda: false })).toBeNull();
    expect(startupProblem({ auth: 'env-token', host: '0.0.0.0', lambda: false })).toMatch(/LENS_AUTH=github/);
    expect(startupProblem({ auth: 'env-token', host: '192.168.1.5', lambda: false })).toMatch(/not 192\.168\.1\.5/);
    expect(startupProblem({ auth: 'env-token', host: '127.0.0.1', lambda: true, store: 'dynamodb' })).toMatch(/never runs in AWS Lambda/);
  });

  it('lets github mode run anywhere, but in Lambda only with sessions in DynamoDB', () => {
    expect(startupProblem({ auth: 'github', host: '0.0.0.0', lambda: false })).toBeNull();
    expect(startupProblem({ auth: 'github', host: '0.0.0.0', lambda: true, store: 'dynamodb' })).toBeNull();
    expect(startupProblem({ auth: 'github', host: '0.0.0.0', lambda: true, store: 'memory' })).toMatch(/LENS_STORE=dynamodb/);
    expect(startupProblem({ auth: 'github', host: '0.0.0.0', lambda: true })).toMatch(/LENS_STORE=dynamodb/);
  });

  it('knows loopback addresses', () => {
    expect(['127.0.0.1', '127.1.2.3', '[::1]', 'LOCALHOST'].every(isLoopback)).toBe(true);
    expect(['0.0.0.0', '::', '10.0.0.1', 'localhost.evil.example', '127.0.0.1.evil.example'].some(isLoopback)).toBe(false);
  });
});

describe('Sealer', () => {
  it('opens only what it sealed, for the same purpose, unchanged', () => {
    const a = new Sealer(settings.sessionSecret, 'session tokens');
    const sealed = a.seal('gho_made_up');
    expect(sealed).not.toContain('gho_made_up');
    expect(a.open(sealed)).toBe('gho_made_up');
    expect(new Sealer(settings.sessionSecret, 'sign-in').open(sealed)).toBeNull();
    expect(new Sealer('another-made-up-secret-of-enough-length', 'session tokens').open(sealed)).toBeNull();
    const flipped = Buffer.from(sealed, 'base64url');
    flipped[flipped.length - 1] ^= 1;
    expect(a.open(flipped.toString('base64url'))).toBeNull();
    expect(a.open('garbage')).toBeNull();
  });

  it('refuses a short secret', () => {
    expect(() => new Sealer('short', 'x')).toThrow(/32/);
  });
});

describe('GitHub OAuth helpers', () => {
  it('asks GitHub for the code with state and a PKCE S256 challenge, and no client secret', () => {
    const url = new URL(authorizeUrl({ clientId: 'Iv1.test', clientSecret: 'never-in-url' }, { redirectUri: 'http://localhost:4200/api/auth/callback', state: 's1', challenge: 'c1' }));
    expect(url.origin + url.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ client_id: 'Iv1.test', state: 's1', code_challenge: 'c1', code_challenge_method: 'S256' });
    expect(url.toString()).not.toContain('never-in-url');
  });

  it('allows listed logins and members of listed organizations; an empty list allows everyone', () => {
    expect(isAllowed(['Alice'], 'alice', [])).toBe(true);
    expect(isAllowed(['acme'], 'bob', ['ACME'])).toBe(true);
    expect(isAllowed(['alice', 'acme'], 'mallory', ['other'])).toBe(false);
    expect(isAllowed([], 'anyone', [])).toBe(true);
  });

  it('returns only to paths inside Lens', () => {
    expect(safeNext('/r/acme/docs?path=a.md')).toBe('/r/acme/docs?path=a.md');
    for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', 'evil', '', undefined, 42, '/a b']) expect(safeNext(bad)).toBe('/');
  });
});

/** A made-up GitHub: tokens, /user, /user/orgs and revocation, recording what Lens asked for. */
function fakeGitHub(opts: { login?: string; orgs?: string[]; expiresIn?: number; refreshFails?: boolean } = {}) {
  const calls: { url: string; body: Record<string, string> }[] = [];
  let n = 0;
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const f = (async (input: string, init?: { body?: string }) => {
    const url = input;
    const body = init?.body ? (JSON.parse(init.body) as Record<string, string>) : {};
    calls.push({ url, body });
    if (url === 'https://github.com/login/oauth/access_token') {
      if (body.grant_type === 'refresh_token' && opts.refreshFails) return json({ error: 'bad_refresh_token' });
      n++;
      return json({ access_token: `ghu_made_up_${n}`, expires_in: opts.expiresIn ?? 28800, refresh_token: `ghr_made_up_${n}`, refresh_token_expires_in: 15897600 });
    }
    if (url === 'https://api.github.com/user') return json({ login: opts.login ?? 'alice' });
    if (url.startsWith('https://api.github.com/user/orgs')) return json((opts.orgs ?? []).map((login) => ({ login })));
    if (url.includes('/applications/')) return new Response(null, { status: 204 });
    return json({ message: 'Not Found' }, 404);
  }) as unknown as typeof fetch;
  return { f, calls };
}

function setup(gh = fakeGitHub(), s: AuthSettings = settings) {
  const clock = { now: Date.now() };
  const store = new MemoryStore(() => clock.now);
  const auth = new AuthService(store).configure(s);
  auth.fetch = gh.f;
  auth.now = () => clock.now;
  return { auth, store, gh, clock };
}

const cookieValue = (setCookie: string[], name: string) => readCookie(setCookie.map((c) => c.split(';')[0]).join('; '), name);

/** Runs login and callback as a browser would; returns the callback's outcome. */
async function signIn(auth: AuthService, gh: ReturnType<typeof fakeGitHub>, next?: string) {
  const start = auth.startLogin(next);
  const state = new URL(start.redirect).searchParams.get('state')!;
  const challenge = new URL(start.redirect).searchParams.get('code_challenge')!;
  const cookie = `${SIGN_IN_COOKIE}=${cookieValue(start.cookies, SIGN_IN_COOKIE)}`;
  const done = await auth.finishLogin(cookie, { code: 'made-up-code', state });
  const exchange = gh.calls.find((c) => c.body.code === 'made-up-code');
  return { start, done, challenge, exchange };
}

describe('AuthService sign-in (D-045)', () => {
  it('signs in: state checked, PKCE verifier sent, a session cookie that is only a random ID', async () => {
    const { auth, store, gh } = setup();
    const { start, done, challenge, exchange } = await signIn(auth, gh, '/r/acme/docs');
    expect(start.cookies[0]).toMatch(/^__Host-lens_signin=.+; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=600$/);
    expect(pkceChallenge(exchange!.body.code_verifier)).toBe(challenge);
    expect(exchange!.body.redirect_uri).toBe('http://localhost:4200/api/auth/callback');
    expect(done.redirect).toBe('http://localhost:4200/r/acme/docs');
    const session = done.cookies.find((c) => c.startsWith(SESSION_COOKIE))!;
    expect(session).toMatch(/; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=\d+$/);
    expect(session).not.toContain('ghu_');
    expect(done.cookies.find((c) => c.startsWith(SIGN_IN_COOKIE))).toContain('Max-Age=0');
    const id = cookieValue(done.cookies, SESSION_COOKIE)!;
    expect(await auth.userFor(`${SESSION_COOKIE}=${id}`)).toEqual({ login: 'alice', token: 'ghu_made_up_1' });
    // The store keeps the tokens sealed, under a hash of the ID.
    const raw = JSON.stringify([...(store as unknown as { items: Map<string, unknown> }).items.entries()]);
    expect(raw).not.toContain('ghu_made_up_1');
    expect(raw).not.toContain('ghr_made_up_1');
    expect(raw).not.toContain(id);
  });

  it('refuses a callback whose state does not match, or with no sign-in cookie', async () => {
    const { auth } = setup();
    const start = auth.startLogin('/');
    const cookie = `${SIGN_IN_COOKIE}=${cookieValue(start.cookies, SIGN_IN_COOKIE)}`;
    expect((await auth.finishLogin(cookie, { code: 'c', state: 'forged' })).redirect).toBe('http://localhost:4200/sign-in?problem=expired');
    expect((await auth.finishLogin(undefined, { code: 'c', state: new URL(start.redirect).searchParams.get('state') })).redirect).toContain('problem=expired');
    expect((await auth.finishLogin(cookie, { error: 'access_denied' })).redirect).toContain('problem=denied');
  });

  it('turns away someone not in LENS_ALLOWED_USERS, revokes their token and keeps no session', async () => {
    const gh = fakeGitHub({ login: 'mallory', orgs: ['elsewhere'] });
    const { auth, store } = setup(gh);
    const { done } = await signIn(auth, gh);
    expect(done.redirect).toBe('http://localhost:4200/not-allowed');
    expect(done.cookies.some((c) => c.startsWith(SESSION_COOKIE))).toBe(false);
    expect(gh.calls.some((c) => c.url.endsWith('/applications/Iv1.test/token') && c.body.access_token === 'ghu_made_up_1')).toBe(true);
    expect((store as unknown as { items: Map<string, unknown> }).items.size).toBe(0);
  });

  it('lets in a member of an allowed organization', async () => {
    const gh = fakeGitHub({ login: 'bob', orgs: ['acme'] });
    const { auth } = setup(gh, { ...settings, allowed: ['acme'] });
    expect((await signIn(auth, gh)).done.redirect).toBe('http://localhost:4200/');
  });

  it('refreshes a token about to expire, once, even for parallel requests', async () => {
    const gh = fakeGitHub({ expiresIn: 60 });
    const { auth } = setup(gh);
    const { done } = await signIn(auth, gh);
    const cookie = `${SESSION_COOKIE}=${cookieValue(done.cookies, SESSION_COOKIE)}`;
    const [a, b] = await Promise.all([auth.userFor(cookie), auth.userFor(cookie)]);
    expect(a?.token).toBe('ghu_made_up_2');
    expect(b?.token).toBe('ghu_made_up_2');
    expect(gh.calls.filter((c) => c.body.grant_type === 'refresh_token')).toHaveLength(1);
    expect(gh.calls.find((c) => c.body.grant_type === 'refresh_token')!.body.refresh_token).toBe('ghr_made_up_1');
  });

  it('ends the session when the refresh fails', async () => {
    const gh = fakeGitHub({ expiresIn: 60, refreshFails: true });
    const { auth } = setup(gh);
    const { done } = await signIn(auth, gh);
    const cookie = `${SESSION_COOKIE}=${cookieValue(done.cookies, SESSION_COOKIE)}`;
    expect(await auth.userFor(cookie)).toBeNull();
    expect(await auth.userFor(cookie)).toBeNull();
  });

  it('ends a session after a week', async () => {
    const gh = fakeGitHub({ expiresIn: 0 });
    const { auth, clock } = setup(gh);
    const { done } = await signIn(auth, gh);
    const cookie = `${SESSION_COOKIE}=${cookieValue(done.cookies, SESSION_COOKIE)}`;
    expect(done.cookies.find((c) => c.startsWith(SESSION_COOKIE))).toContain(`Max-Age=${7 * 24 * 3600}`);
    expect(await auth.userFor(cookie)).not.toBeNull();
    clock.now += 7 * 24 * 3600_000 + 1;
    expect(await auth.userFor(cookie)).toBeNull();
  });

  it('signs out: the session is gone, the token revoked at GitHub, the cookie cleared', async () => {
    const gh = fakeGitHub();
    const { auth } = setup(gh);
    const { done } = await signIn(auth, gh);
    const cookie = `${SESSION_COOKIE}=${cookieValue(done.cookies, SESSION_COOKIE)}`;
    const out = await auth.logout(cookie);
    expect(out.redirect).toBe('http://localhost:4200/signed-out');
    expect(out.cookies[0]).toMatch(/^__Host-lens_session=; .*Max-Age=0$/);
    expect(gh.calls.some((c) => c.url.endsWith('/applications/Iv1.test/token') && c.body.access_token === 'ghu_made_up_1')).toBe(true);
    expect(await auth.userFor(cookie)).toBeNull();
  });

  it('ignores unknown and oversized session cookies', async () => {
    const { auth } = setup();
    expect(await auth.userFor(undefined)).toBeNull();
    expect(await auth.userFor(`${SESSION_COOKIE}=nope`)).toBeNull();
    expect(await auth.userFor(`${SESSION_COOKIE}=${'x'.repeat(500)}`)).toBeNull();
  });
});
