import { runAs } from '../auth/request-user.js';
import { GithubService, type GhRepo } from './github.service.js';

const repo = (full: string): GhRepo =>
  ({ name: full.split('/')[1], full_name: full, owner: { login: full.split('/')[0] } }) as GhRepo;

describe('GithubService.listRepos', () => {
  it('keeps the owner and their organizations, drops collaborator-only repos', async () => {
    process.env.GITHUB_TOKEN ??= 'test';
    const gh = new GithubService();
    const pages: Record<string, unknown[]> = {
      '/user/orgs': [{ login: 'sdlc-experts' }, { login: 'Fullhouse-Dating' }],
      '/user/repos': [repo('noamyg/madlan'), repo('sdlc-experts/site'), repo('fullhouse-dating/app'), repo('brilium/lambda')],
    };
    gh.paginate = (async (path: string) => pages[path.split('?')[0]] ?? []) as GithubService['paginate'];
    const names = (await runAs({ login: 'noamyg', token: 't' }, () => gh.listRepos())).map((r) => r.full_name);
    expect(names).toEqual(['noamyg/madlan', 'sdlc-experts/site', 'fullhouse-dating/app']);
  });
});

describe('GithubService per person (D-044)', () => {
  it("keeps each person their own organizations, never another person's", async () => {
    const gh = new GithubService();
    const orgsOf: Record<string, unknown[]> = { alice: [{ login: 'acme' }], bob: [{ login: 'other' }] };
    gh.paginate = (async (path: string) => (path.startsWith('/user/orgs') ? (orgsOf[gh.login] ?? []) : [])) as GithubService['paginate'];
    const a = await runAs({ login: 'alice', token: 't1' }, () => gh.allowedOwners());
    const b = await runAs({ login: 'bob', token: 't2' }, () => gh.allowedOwners());
    expect([...a]).toEqual(['alice', 'acme']);
    expect([...b]).toEqual(['bob', 'other']);
  });

  it('never calls GitHub outside a request', async () => {
    const gh = new GithubService();
    await expect(gh.request('/user')).rejects.toThrow('Sign in with GitHub');
  });

  it("reads a repository's permissions with the person's token, and treats 404 as no access", async () => {
    const gh = new GithubService();
    const seen: string[] = [];
    gh.request = (async (path: string) => {
      seen.push(`${gh.login} ${path}`);
      if (path === '/repos/acme/secret') throw new (await import('@nestjs/common')).HttpException('nope', 404);
      return { permissions: { pull: true, push: gh.login === 'alice', admin: false } };
    }) as GithubService['request'];
    expect(await runAs({ login: 'alice', token: 't' }, () => gh.permissions('acme/docs'))).toMatchObject({ push: true });
    expect(await runAs({ login: 'bob', token: 't' }, () => gh.permissions('acme/docs'))).toMatchObject({ push: false });
    expect(await runAs({ login: 'bob', token: 't' }, () => gh.permissions('acme/secret'))).toBeNull();
    expect(seen).toEqual(['alice /repos/acme/docs', 'bob /repos/acme/docs', 'bob /repos/acme/secret']);
  });
});
