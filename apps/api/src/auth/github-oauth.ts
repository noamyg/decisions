/**
 * GitHub's web sign-in for the Lens GitHub App, with state and PKCE (D-045). Node's fetch only, no
 * dependency. A user token lasts 8 hours and comes with a refresh token; both stay on the server.
 */
export interface OAuthClient {
  clientId: string;
  /** Never log, return or serialise it (D-006). */
  clientSecret: string;
}

export interface UserTokens {
  access: string;
  /** Epoch ms; null when the App's user tokens don't expire. */
  accessExpires: number | null;
  refresh: string | null;
  refreshExpires: number | null;
}

export class OAuthError extends Error {}

type Fetch = typeof fetch;

export function authorizeUrl(c: OAuthClient, o: { redirectUri: string; state: string; challenge: string }): string {
  const q = new URLSearchParams({
    client_id: c.clientId,
    redirect_uri: o.redirectUri,
    state: o.state,
    code_challenge: o.challenge,
    code_challenge_method: 'S256',
    // Lets a person who is signed in to GitHub choose which account signs in to Lens.
    prompt: 'select_account',
  });
  return `https://github.com/login/oauth/authorize?${q}`;
}

async function tokenRequest(c: OAuthClient, params: Record<string, string>, now: number, f: Fetch): Promise<UserTokens> {
  const res = await f('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'lens' },
    body: JSON.stringify({ client_id: c.clientId, client_secret: c.clientSecret, ...params }),
  });
  // GitHub answers errors here with 200 and an `error` field.
  const body = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    refresh_token?: string;
    refresh_token_expires_in?: number;
    error?: string;
  };
  if (!res.ok || !body.access_token) throw new OAuthError(body.error ?? `GitHub ${res.status}`);
  return {
    access: body.access_token,
    accessExpires: body.expires_in ? now + body.expires_in * 1000 : null,
    refresh: body.refresh_token ?? null,
    refreshExpires: body.refresh_token_expires_in ? now + body.refresh_token_expires_in * 1000 : null,
  };
}

export function exchangeCode(c: OAuthClient, o: { code: string; verifier: string; redirectUri: string }, now = Date.now(), f: Fetch = fetch) {
  return tokenRequest(c, { code: o.code, code_verifier: o.verifier, redirect_uri: o.redirectUri }, now, f);
}

export function refreshTokens(c: OAuthClient, refresh: string, now = Date.now(), f: Fetch = fetch) {
  return tokenRequest(c, { grant_type: 'refresh_token', refresh_token: refresh }, now, f);
}

/** Revokes the user's token at GitHub. Answers whether GitHub confirmed it; the session is gone either way. */
export async function revokeToken(c: OAuthClient, access: string, f: Fetch = fetch): Promise<boolean> {
  const res = await f(`https://api.github.com/applications/${encodeURIComponent(c.clientId)}/token`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Basic ${Buffer.from(`${c.clientId}:${c.clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
      'User-Agent': 'lens',
    },
    body: JSON.stringify({ access_token: access }),
  }).catch(() => null);
  return res?.status === 204;
}

/**
 * Whether a person may sign in: `allowed` lists GitHub logins or organizations (LENS_ALLOWED_USERS).
 * An empty list lets in anyone the GitHub App lets in.
 */
export function isAllowed(allowed: string[], login: string, orgs: string[]): boolean {
  if (!allowed.length) return true;
  const mine = new Set([login, ...orgs].map((s) => s.toLowerCase()));
  return allowed.some((a) => mine.has(a.toLowerCase()));
}

/** A path inside Lens to return to after sign-in; anything else (another site, `//host`) becomes `/`. */
export function safeNext(next: unknown): string {
  return typeof next === 'string' && /^\/(?![/\\])[^\s]*$/.test(next) && next.length <= 500 ? next : '/';
}
