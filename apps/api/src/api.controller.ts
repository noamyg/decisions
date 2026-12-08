import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, Post, Query } from '@nestjs/common';
import { AnalysisService } from './analysis/analysis.service.js';
import { config } from './config.js';
import { GithubService } from './github/github.service.js';
import { LensRepoService } from './lens/lens-repo.service.js';
import { checkMdPath, ProposalError } from './lens/proposal.js';
import { NAME } from './params.js';
import { ReposService } from './repos/repos.service.js';

function check(value: string, re: RegExp, what: string): string {
  if (!re.test(value)) throw new BadRequestException(`Bad ${what}`);
  return value;
}

/** A repository-relative Markdown path, or 400 (D-034). */
function mdPath(path: unknown): string {
  try {
    return checkMdPath(path);
  } catch (e) {
    throw new BadRequestException((e as ProposalError).message);
  }
}

@Controller()
export class ApiController {
  constructor(
    private readonly gh: GithubService,
    private readonly repos: ReposService,
    private readonly analysis: AnalysisService,
    private readonly lens: LensRepoService,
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

  /** The landing card: repository facts and the widgets LENS.md declares (D-037). */
  @Get('repos/:owner/:repo/card')
  async card(@Param('owner') owner: string, @Param('repo') repo: string) {
    return this.lens.card(await this.full(owner, repo));
  }

  /** The project tree, classified by LENS.md, with waiting Lens pull requests. */
  @Get('repos/:owner/:repo/tree')
  async tree(@Param('owner') owner: string, @Param('repo') repo: string, @Query('fresh') fresh?: string) {
    return this.lens.tree(await this.full(owner, repo), fresh === '1');
  }

  /** One Markdown file, read through LENS.md. */
  @Get('repos/:owner/:repo/file')
  async file(@Param('owner') owner: string, @Param('repo') repo: string, @Query('path') path?: string) {
    return this.lens.file(await this.full(owner, repo), mdPath(path));
  }

  /** "Propose changes": one app-authored pull request that changes Markdown files only (D-034, D-036). */
  @Post('repos/:owner/:repo/proposals')
  async propose(@Param('owner') owner: string, @Param('repo') repo: string, @Body() body: { title?: unknown; description?: unknown; changes?: unknown }) {
    return this.lens.propose(await this.full(owner, repo), body ?? {}, config.owner);
  }

  /** The exact commit a proposal would make, checked but not written: the diff "Propose changes" shows (D-036). */
  @Post('repos/:owner/:repo/proposals/preview')
  async preview(@Param('owner') owner: string, @Param('repo') repo: string, @Body() body: { changes?: unknown }) {
    return this.lens.preview(await this.full(owner, repo), body ?? {});
  }

  /** Onboarding (or a Lens release's refresh): the exact files it would write and what Lens inferred. Writes nothing (M7). */
  @Post('repos/:owner/:repo/onboarding/preview')
  async onboardingPreview(@Param('owner') owner: string, @Param('repo') repo: string) {
    return this.lens.previewOnboarding(await this.full(owner, repo));
  }

  /** Opens the onboarding (or refresh) pull request as the App, only when a person clicks (D-034, M7). */
  @Post('repos/:owner/:repo/onboarding')
  async onboard(@Param('owner') owner: string, @Param('repo') repo: string) {
    return this.lens.onboard(await this.full(owner, repo), config.owner);
  }

  /** Analyze any Markdown document (D-029). */
  @Post('repos/:owner/:repo/analysis')
  async analyze(@Param('owner') owner: string, @Param('repo') repo: string, @Body() body: { path?: unknown }) {
    return this.analysis.analyze(await this.full(owner, repo), mdPath(body?.path));
  }

  /** Find conflicts within the item's collection, only when asked for (D-029). */
  @Post('repos/:owner/:repo/conflicts')
  async conflicts(@Param('owner') owner: string, @Param('repo') repo: string, @Body() body: { path?: unknown }) {
    return this.analysis.conflicts(await this.full(owner, repo), mdPath(body?.path));
  }
}
