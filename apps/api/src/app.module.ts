import { Module } from '@nestjs/common';
import { AnalysisService } from './analysis/analysis.service.js';
import { ApiController } from './api.controller.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthService, STORE } from './auth/auth.service.js';
import { DynamoStore } from './auth/dynamo-store.js';
import { MemoryStore } from './auth/store.js';
import { config } from './config.js';
import { GithubService } from './github/github.service.js';
import { LensRepoService } from './lens/lens-repo.service.js';
import { ReposService } from './repos/repos.service.js';

@Module({
  controllers: [ApiController, AuthController],
  // Sessions: in memory on one machine, in Lens's DynamoDB table when hosted (D-042).
  providers: [{ provide: STORE, useValue: config.store.kind === 'dynamodb' ? new DynamoStore(config.store) : new MemoryStore() }, AuthService, GithubService, ReposService, AnalysisService, LensRepoService],
})
export class AppModule {}
