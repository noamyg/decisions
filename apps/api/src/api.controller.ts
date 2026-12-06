import { BadRequestException, Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { AnalysisService } from './analysis/analysis.service.js';
import { config } from './config.js';
import { DecisionsService } from './decisions/decisions.service.js';
import { ReposService } from './repos/repos.service.js';

const NAME = /^[A-Za-z0-9._-]{1,100}$/;
const ID = /^D-\d{2,}$/;

function check(value: string, re: RegExp, what: string): string {
  if (!re.test(value)) throw new BadRequestException(`Bad ${what}`);
  return value;
}

@Controller()
export class ApiController {
  constructor(
    private readonly repos: ReposService,
    private readonly decisions: DecisionsService,
    private readonly analysis: AnalysisService,
  ) {}

  @Get('me')
  me() {
    return { login: config.owner, auth: 'env-token' };
  }

  @Get('repos')
  list() {
    return this.repos.list();
  }

  @Get('repos/:repo/decisions')
  scan(@Param('repo') repo: string, @Query('fresh') fresh?: string) {
    return this.decisions.scan(check(repo, NAME, 'repo'), fresh === '1');
  }

  @Post('repos/:repo/decisions/:id/status')
  status(@Param('repo') repo: string, @Param('id') id: string, @Body() body: { status?: string }) {
    return this.decisions.changeStatus(check(repo, NAME, 'repo'), check(id, ID, 'id'), String(body?.status ?? ''));
  }

  @Post('repos/:repo/decisions/:id/analysis')
  analyze(@Param('repo') repo: string, @Param('id') id: string) {
    return this.analysis.analyze(check(repo, NAME, 'repo'), check(id, ID, 'id'));
  }
}
