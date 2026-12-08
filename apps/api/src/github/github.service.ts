import { HttpException, Injectable, Logger } from '@nestjs/common';
import { createSign } from 'node:crypto';
import { config } from '../config.js';

const API = 'https://api.github.com';

export interface GhOrg {
  login: string;
  avatar_url: string;
  description: string | null;
}

export interface GhRepo {
  name: string;
  full_name: string;
  private: boolean;
  description: string | null;
  default_branch: string;
  pushed_at: string;
  html_url: string;
  language: string | null;
  archived: boolean;
  fork: boolean;
  owner: { login: string };
}

/** Thin GitHub REST/GraphQL client. Reads as noamyg (env token); writes PRs as the GitHub App when configured. */
@Injectable()
export class GithubService {
  private readonly log = new Logger(GithubService.name);
  private installationTokens = new Map<number, { token: string; expires: number }>();

  async request<T>(path: string, init: RequestInit = {}, token = config.githubToken): Promise<T> {
    const res = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'lens',
        Authorization: `Bearer ${token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers as Record<string, string> | undefined),
      },
    });
    if (!res.ok) {
      const text = await res.text();
      this.log.warn(`${init.method ?? 'GET'} ${path} → ${res.status}`);
      throw new HttpException({ message: `GitHub ${res.status}`, detail: safeMessage(text) }, res.status);
    }
    return (res.status === 204 ? undefined : await res.json()) as T;
  }

  async paginate<T>(path: string, token?: string, pick?: (page: any) => T[]): Promise<T[]> {
    const out: T[] = [];
    for (let page = 1; page < 50; page++) {
      const sep = path.includes('?') ? '&' : '?';
      const data = await this.request<any>(`${path}${sep}per_page=100&page=${page}`, {}, token);
      const items: T[] = pick ? pick(data) : data;
      out.push(...items);
      if (items.length < 100) break;
    }
    return out;
  }

  graphql<T>(query: string, variables: Record<string, unknown>): Promise<{ data: T }> {
    return this.request('/graphql', { method: 'POST', body: JSON.stringify({ query, variables }) });
  }

  private ownersCache: { at: number; orgs: GhOrg[] } | null = null;

  /** Organizations the owner belongs to (needs the token's read:org scope). Cached for 5 minutes. */
  async orgs(): Promise<GhOrg[]> {
    if (this.ownersCache && Date.now() - this.ownersCache.at < 300_000) return this.ownersCache.orgs;
    const orgs = await this.paginate<GhOrg>('/user/orgs');
    this.ownersCache = { at: Date.now(), orgs };
    return orgs;
  }

  /** Accounts whose repos Lens may show: the owner plus their organizations. */
  async allowedOwners(): Promise<Set<string>> {
    return new Set([config.owner, ...(await this.orgs()).map((o) => o.login)].map((l) => l.toLowerCase()));
  }

  /** The owner's own repos plus every repo they can access in their organizations (collaborator-only repos elsewhere are left out). */
  async listRepos(): Promise<GhRepo[]> {
    const allowed = await this.allowedOwners();
    const repos = await this.paginate<GhRepo>('/user/repos?affiliation=owner,organization_member&sort=pushed');
    return repos.filter((r) => allowed.has(r.owner.login.toLowerCase()));
  }

  get appConfigured(): boolean {
    return !!config.app;
  }

  /** The account name GitHub shows for pull requests the App opens, or null when it is not known. */
  get appLogin(): string | null {
    return config.app?.slug ? `${config.app.slug}[bot]` : null;
  }

  get installUrl(): string | null {
    return config.app?.slug ? `https://github.com/apps/${config.app.slug}/installations/new` : null;
  }

  /** Repos the GitHub App is installed on in the owner's account and organizations, by full name → installation id. */
  async appRepos(): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (!config.app) return map;
    // The app is public (so organizations can install it), so anyone may install it. Only installations on
    // the owner's account or their organizations count; others are never given a token (D-017).
    const allowed = await this.allowedOwners();
    const installations = await this.request<{ id: number; account: { login: string } | null }[]>('/app/installations', {}, this.appJwt());
    for (const inst of installations) {
      if (!inst.account || !allowed.has(inst.account.login.toLowerCase())) continue;
      const token = await this.installationToken(inst.id);
      const repos = await this.paginate<GhRepo>('/installation/repositories', token, (p) => p.repositories);
      for (const r of repos) map.set(r.full_name.toLowerCase(), inst.id);
    }
    return map;
  }

  async installationToken(installationId: number): Promise<string> {
    const hit = this.installationTokens.get(installationId);
    if (hit && hit.expires > Date.now() + 60_000) return hit.token;
    const res = await this.request<{ token: string; expires_at: string }>(
      `/app/installations/${installationId}/access_tokens`,
      { method: 'POST' },
      this.appJwt(),
    );
    this.installationTokens.set(installationId, { token: res.token, expires: Date.parse(res.expires_at) });
    return res.token;
  }

  private appJwt(): string {
    if (!config.app) throw new Error('GitHub App not configured');
    const now = Math.floor(Date.now() / 1000);
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iat: now - 60, exp: now + 540, iss: config.app.id })}`;
    const sig = createSign('RSA-SHA256').update(unsigned).sign(config.app.privateKey, 'base64url');
    return `${unsigned}.${sig}`;
  }
}

function safeMessage(text: string): string {
  try {
    return (JSON.parse(text) as { message?: string }).message ?? 'error';
  } catch {
    return text.slice(0, 200);
  }
}
