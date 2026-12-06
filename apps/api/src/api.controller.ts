import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, Post, Query } from '@nestjs/common';
import { AnalysisService } from './analysis/analysis.service.js';
import { config } from './config.js';
import { DecisionsService } from './decisions/decisions.service.js';
import { GithubService } from './github/github.service.js';
import { ID, NAME } from './params.js';
import { ReposService } from './repos/repos.service.js';

function check(value: string, re: RegExp, what: string): string {
  if (!re.test(value)) throw new BadRequestException(`Bad ${what}`);
  return value;
}

@Controller()
export class ApiController {
  constructor(
    private readonly gh: GithubService,
    private readonly repos: ReposService,
    private readonly decisions: DecisionsService,
    private readonly analysis: AnalysisService,
  ) {}

  /** "owner/repo", only for the owner's account and their organizations (D-016). */
  private async full(owner: string, repo: string): Promise<string> {
    check(owner, NAME, 'owner');
    check(repo, NAME, 'repo');
    if (!(await this.gh.allowedOwners()).has(owner.toLowerCase())) throw new ForbiddenException(`${owner} is not ${config.owner} or one of their organizations`);
    return `${owner}/${repo}`;
  }

  @Get('me')
  me() {
    return { login: config.owner, auth: 'env-token' };
  }

  @Get('repos')
  list() {
    return this.repos.list();
  }

  @Get('repos/:owner/:repo/decisions')
  async scan(@Param('owner') owner: string, @Param('repo') repo: string, @Query('fresh') fresh?: string) {
    return this.decisions.scan(await this.full(owner, repo), fresh === '1');
  }

  @Post('repos/:owner/:repo/decisions/:id/status')
  async status(@Param('owner') owner: string, @Param('repo') repo: string, @Param('id') id: string, @Body() body: { status?: string }) {
    return this.decisions.changeStatus(await this.full(owner, repo), check(id, ID, 'id'), String(body?.status ?? ''));
  }

  @Post('repos/:owner/:repo/decisions/:id/analysis')
  async analyze(@Param('owner') owner: string, @Param('repo') repo: string, @Param('id') id: string) {
    return this.analysis.analyze(await this.full(owner, repo), check(id, ID, 'id'));
  }

  @Post('repos/:owner/:repo/decisions/:id/conflicts')
  async conflicts(@Param('owner') owner: string, @Param('repo') repo: string, @Param('id') id: string) {
    return this.analysis.conflicts(await this.full(owner, repo), check(id, ID, 'id'));
  }
}
