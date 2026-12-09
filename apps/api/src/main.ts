import './hosted-settings.js';
import './config.js';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { startupProblem } from './auth/mode.js';
import { config } from './config.js';
import { configure } from './setup.js';

async function bootstrap() {
  // Fail closed (D-044): env-token mode never runs in Lambda or on a public address.
  const problem = startupProblem({ auth: config.auth, host: config.host, lambda: !!process.env.AWS_LAMBDA_FUNCTION_NAME, store: config.store.kind });
  if (problem) {
    console.error(`Lens API will not start: ${problem}`);
    process.exit(1);
  }
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configure(app);
  await app.listen(config.port, config.host);
  const who = config.auth === 'github' ? `GitHub sign-in${config.signIn!.allowed.length ? ', allowed users only' : ''}` : `acting as ${config.owner} (env token)`;
  console.log(`Lens API on http://${config.host}:${config.port}/api (${who}; GitHub App: ${config.app ? 'on' : 'off'}; sessions: ${config.store.kind === 'dynamodb' ? `DynamoDB ${config.store.table}` : 'memory'})`);
}
await bootstrap();
