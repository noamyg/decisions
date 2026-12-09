import { Module } from '@nestjs/common';
import { AnalysisService } from './analysis/analysis.service.js';
import { ApiController } from './api.controller.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthService, STORE } from './auth/auth.service.js';
import { MemoryStore } from './auth/store.js';
import { GithubService } from './github/github.service.js';
import { LensRepoService } from './lens/lens-repo.service.js';
import { ReposService } from './repos/repos.service.js';

@Module({
  controllers: [ApiController, AuthController],
  // Sessions live in memory on one machine; the hosted Lens provides its DynamoDB store here (D-042).
  providers: [{ provide: STORE, useValue: new MemoryStore() }, AuthService, GithubService, ReposService, AnalysisService, LensRepoService],
})
export class AppModule {}
