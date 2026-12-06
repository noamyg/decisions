import './config.js';
import { NestFactory } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { config } from './config.js';
import { checkRequest } from './request-guard.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  // The UI on GitHub Pages calls this localhost API; Chrome's Private/Local Network Access needs this header.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.headers['access-control-request-private-network']) res.setHeader('Access-Control-Allow-Private-Network', 'true');
    next();
  });
  // Refuse forged cross-site requests and rebinding before anything else runs (D-018).
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'OPTIONS') return next();
    const denied = checkRequest(
      { method: req.method, host: req.headers.host, origin: req.headers.origin, contentType: req.headers['content-type'] },
      config.corsOrigins,
      config.port,
    );
    if (denied) return res.status(denied.status).json({ statusCode: denied.status, message: denied.message });
    next();
  });
  app.enableCors({ origin: config.corsOrigins, methods: ['GET', 'POST'] });
  await app.listen(config.port, '127.0.0.1');
  console.log(`Decisions API on http://localhost:${config.port}/api (GitHub App: ${config.app ? 'on' : 'off, using env token'})`);
}
await bootstrap();
