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
    const names = (await gh.listRepos()).map((r) => r.full_name);
    expect(names).toEqual(['noamyg/madlan', 'sdlc-experts/site', 'fullhouse-dating/app']);
  });
});
