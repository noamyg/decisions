import { Module } from '@nestjs/common';
import { AnalysisService } from './analysis/analysis.service.js';
import { ApiController } from './api.controller.js';
import { DecisionsService } from './decisions/decisions.service.js';
import { GithubService } from './github/github.service.js';
import { ReposService } from './repos/repos.service.js';

@Module({
  controllers: [ApiController],
  providers: [GithubService, ReposService, DecisionsService, AnalysisService],
})
export class AppModule {}
