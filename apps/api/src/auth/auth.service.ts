import { Inject, Injectable, Logger } from '@nestjs/common';
import { config } from '../config.js';
import { authorizeUrl, exchangeCode, isAllowed, OAuthError, refreshTokens, revokeToken, safeNext, type OAuthClient, type UserTokens } from './github-oauth.js';
import type { RequestUser } from './request-user.js';
import { hashId, pkceChallenge, randomId, Sealer } from './seal.js';
import type { Store } from './store.js';

export const STORE = Symbol('Store');

export const SESSION_COOKIE = '__Host-lens_session';
export const SIGN_IN_COOKIE = '__Host-lens_signin';
const SESSION_MS = 7 * 24 * 3600_000;
const SIGN_IN_MS = 10 * 60_000;
/** Refresh a user token this long before GitHub says it expires. */
const REFRESH_EARLY_MS = 5 * 60_000;

interface Session {
  login: string;
  /** Sealed: the store never holds a usable token (D-045). */
  access: string;
  accessExpires: number | null;
  refresh: string | null;
  refreshExpires: number | null;
  expires: number;
}

interface SignIn {
  state: string;
  verifier: string;
  next: string;
}

/** What a sign-in step answers: where to send the browser, and the cookies to set. */
export interface Outcome {
  redirect: string;
  cookies: string[];
}

export interface AuthSettings {
  clientId: string;
  clientSecret: string;
  sessionSecret: string;
  url: string;
  allowed: string[];
}

export function cookie(name: string, value: string, maxAgeMs: number): string {
  return `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${Math.max(0, Math.floor(maxAgeMs / 1000))}`;
}

export function readCookie(header: string | undefined, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim() || null;
  }
  return null;
}

/**
 * GitHub sign-in, run by the API (D-045): the login redirect, the callback, sessions (with refresh) and
 * sign-out. The browser holds only a random session ID; the tokens stay here, sealed, in the `Store`.
 */
@Injectable()
export class AuthService {
  private readonly log = new Logger(AuthService.name);
  private settings: AuthSettings | undefined;
  private tokens: Sealer | undefined;
  private signIns: Sealer | undefined;
  /** One refresh at a time per session: GitHub refresh tokens work once. */
  private readonly refreshing = new Map<string, Promise<Session | null>>();
  fetch: typeof fetch = (...a) => fetch(...a);
  now: () => number = Date.now;

  constructor(@Inject(STORE) private readonly store: Store) {
    this.configure(config.signIn);
  }

  /** Sign-in settings: config's in the app, made-up ones in tests. */
  configure(settings: AuthSettings | undefined): this {
    this.settings = settings;
    this.tokens = settings && new Sealer(settings.sessionSecret, 'session tokens');
    this.signIns = settings && new Sealer(settings.sessionSecret, 'sign-in');
    return this;
  }

  private get s(): AuthSettings {
    if (!this.settings) throw new Error('Sign-in is off (LENS_AUTH=env-token)');
    return this.settings;
  }

  private get client(): OAuthClient {
    return { clientId: this.s.clientId, clientSecret: this.s.clientSecret };
  }

  private get callbackUrl(): string {
    return `${this.s.url}/api/auth/callback`;
  }

  /** Step 1: send the browser to GitHub, keeping state and the PKCE verifier in a short-lived sealed cookie. */
  startLogin(next: unknown): Outcome {
    const signIn: SignIn = { state: randomId(), verifier: randomId(48), next: safeNext(next) };
    return {
      redirect: authorizeUrl(this.client, { redirectUri: this.callbackUrl, state: signIn.state, challenge: pkceChallenge(signIn.verifier) }),
      cookies: [cookie(SIGN_IN_COOKIE, this.signIns!.seal(JSON.stringify(signIn)), SIGN_IN_MS)],
    };
  }

  /** Step 2: GitHub sends the browser back. Check state, exchange the code, check who it is, start a session. */
  async finishLogin(cookieHeader: string | undefined, query: { code?: unknown; state?: unknown; error?: unknown }): Promise<Outcome> {
    const cleared = cookie(SIGN_IN_COOKIE, '', 0);
    const fail = (problem: string): Outcome => ({ redirect: `${this.s.url}/sign-in?problem=${problem}`, cookies: [cleared] });
    if (query.error === 'access_denied') return fail('denied');
    const sealed = readCookie(cookieHeader, SIGN_IN_COOKIE);
    const opened = sealed ? this.signIns!.open(sealed) : null;
    const signIn = opened ? (JSON.parse(opened) as SignIn) : null;
    if (!signIn || typeof query.state !== 'string' || query.state !== signIn.state || typeof query.code !== 'string') return fail('expired');
    let tokens: UserTokens;
    try {
      tokens = await exchangeCode(this.client, { code: query.code, verifier: signIn.verifier, redirectUri: this.callbackUrl }, this.now(), this.fetch);
    } catch (e) {
      this.log.warn(`Sign-in code exchange failed: ${e instanceof OAuthError ? e.message : 'error'}`);
      return fail('failed');
    }
    const login = await this.githubLogin(tokens.access);
    if (!login) return fail('failed');
    const orgs = this.s.allowed.length && !this.s.allowed.includes(login.toLowerCase()) ? await this.githubOrgs(tokens.access) : [];
    if (!isAllowed(this.s.allowed, login, orgs)) {
      await revokeToken(this.client, tokens.access, this.fetch);
      this.log.warn(`Sign-in refused for a GitHub account not in LENS_ALLOWED_USERS`);
      return { redirect: `${this.s.url}/not-allowed`, cookies: [cleared] };
    }
    const id = randomId();
    const session = this.toSession(login, tokens);
    await this.store.put(`session#${hashId(id)}`, session, session.expires);
    return { redirect: `${this.s.url}${signIn.next}`, cookies: [cleared, cookie(SESSION_COOKIE, id, session.expires - this.now())] };
  }

  /** The signed-in person for a request, refreshing their GitHub token when it is about to expire; null when signed out. */
  async userFor(cookieHeader: string | undefined): Promise<RequestUser | null> {
    if (!this.settings) return null;
    const id = readCookie(cookieHeader, SESSION_COOKIE);
    if (!id || id.length > 100) return null;
    const key = `session#${hashId(id)}`;
    let session = await this.store.get<Session>(key);
    if (!session) return null;
    if (session.accessExpires !== null && session.accessExpires - REFRESH_EARLY_MS <= this.now()) {
      let pending = this.refreshing.get(key);
      if (!pending) {
        pending = this.refresh(key, session).finally(() => this.refreshing.delete(key));
        this.refreshing.set(key, pending);
      }
      session = await pending;
      if (!session) return null;
    }
    const token = this.tokens!.open(session.access);
    return token ? { login: session.login, token } : null;
  }

  private async refresh(key: string, session: Session): Promise<Session | null> {
    const refresh = session.refresh ? this.tokens!.open(session.refresh) : null;
    if (!refresh || (session.refreshExpires !== null && session.refreshExpires <= this.now())) {
      await this.store.delete(key);
      return null;
    }
    try {
      const next = { ...this.toSession(session.login, await refreshTokens(this.client, refresh, this.now(), this.fetch)), expires: session.expires };
      await this.store.put(key, next, next.expires);
      return next;
    } catch {
      await this.store.delete(key);
      return null;
    }
  }

  /** Sign-out: forget the session and revoke the token at GitHub. */
  async logout(cookieHeader: string | undefined): Promise<Outcome> {
    const id = readCookie(cookieHeader, SESSION_COOKIE);
    if (id && this.settings) {
      const key = `session#${hashId(id)}`;
      const session = await this.store.get<Session>(key);
      await this.store.delete(key);
      const token = session ? this.tokens!.open(session.access) : null;
      if (token) {
        if (await revokeToken(this.client, token, this.fetch)) this.log.log('Signed out; GitHub revoked the token');
        else this.log.warn('Signed out, but GitHub did not confirm revoking the token');
      }
    }
    return { redirect: `${this.settings?.url ?? ''}/signed-out`, cookies: [cookie(SESSION_COOKIE, '', 0)] };
  }

  private toSession(login: string, t: UserTokens): Session {
    const now = this.now();
    const ends = [now + SESSION_MS, t.refreshExpires ?? Infinity, t.refresh ? Infinity : (t.accessExpires ?? Infinity)];
    return {
      login,
      access: this.tokens!.seal(t.access),
      accessExpires: t.accessExpires,
      refresh: t.refresh ? this.tokens!.seal(t.refresh) : null,
      refreshExpires: t.refreshExpires,
      expires: Math.min(...ends),
    };
  }

  private async githubLogin(token: string): Promise<string | null> {
    const res = await this.fetch('https://api.github.com/user', { headers: this.ghHeaders(token) }).catch(() => null);
    if (!res?.ok) return null;
    const user = (await res.json()) as { login?: string };
    return user.login ?? null;
  }

  private async githubOrgs(token: string): Promise<string[]> {
    const res = await this.fetch('https://api.github.com/user/orgs?per_page=100', { headers: this.ghHeaders(token) }).catch(() => null);
    if (!res?.ok) return [];
    return ((await res.json()) as { login: string }[]).map((o) => o.login);
  }

  private ghHeaders(token: string) {
    return { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'User-Agent': 'lens', 'X-GitHub-Api-Version': '2022-11-28' };
  }
}
