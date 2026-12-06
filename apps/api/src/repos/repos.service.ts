import { Injectable } from '@nestjs/common';
import { GithubService } from '../github/github.service.js';

export interface RepoSummary {
  name: string;
  fullName: string;
  private: boolean;
  description: string | null;
  language: string | null;
  pushedAt: string;
  url: string;
  archived: boolean;
  fork: boolean;
  appAccess: boolean;
}

@Injectable()
export class ReposService {
  constructor(private readonly gh: GithubService) {}

  async list(): Promise<{ appConfigured: boolean; installUrl: string | null; repos: RepoSummary[] }> {
    const [repos, appRepos] = await Promise.all([this.gh.listOwnerRepos(), this.gh.appRepos()]);
    return {
      appConfigured: this.gh.appConfigured,
      installUrl: this.gh.installUrl,
      repos: repos.map((r) => ({
        name: r.name,
        fullName: r.full_name,
        private: r.private,
        description: r.description,
        language: r.language,
        pushedAt: r.pushed_at,
        url: r.html_url,
        archived: r.archived,
        fork: r.fork,
        appAccess: !this.gh.appConfigured || appRepos.has(r.full_name.toLowerCase()),
      })),
    };
  }
}
