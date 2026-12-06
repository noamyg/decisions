import './config.js';
import { NestFactory } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { config } from './config.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  // The UI on GitHub Pages calls this localhost API; Chrome's Private/Local Network Access needs this header.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.headers['access-control-request-private-network']) res.setHeader('Access-Control-Allow-Private-Network', 'true');
    next();
  });
  app.enableCors({ origin: config.corsOrigins, methods: ['GET', 'POST'] });
  await app.listen(config.port, '127.0.0.1');
  console.log(`Decisions API on http://localhost:${config.port}/api (GitHub App: ${config.app ? 'on' : 'off, using env token'})`);
}
await bootstrap();
