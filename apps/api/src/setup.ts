import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { AuthService } from './auth/auth.service.js';
import { runAs } from './auth/request-user.js';
import { config } from './config.js';
import { checkRequest } from './request-guard.js';

/**
 * Hosts the API answers to: this machine, plus the host people open Lens on when sign-in is on. In Lambda,
 * CloudFront forwards /api to API Gateway, so requests are addressed to its execute-api host (D-043).
 */
export function allowedHosts(): (string | RegExp)[] {
  const local = [`localhost:${config.port}`, `127.0.0.1:${config.port}`, `[::1]:${config.port}`];
  const hosts: (string | RegExp)[] = config.signIn ? [...local, new URL(config.signIn.url).host] : local;
  if (config.lambda) hosts.push(executeApiHost(config.lambda.region));
  return hosts;
}

/** An API Gateway default endpoint in this region, such as abc123.execute-api.eu-north-1.amazonaws.com. */
export function executeApiHost(region: string): RegExp {
  return new RegExp(`^[a-z0-9]+\\.execute-api\\.${region.replace(/[^a-z0-9-]/g, '')}\\.amazonaws\\.com$`);
}

/** Everything main.ts sets up before listening; tests run the same. */
export function configure(app: INestApplication & { useBodyParser?: (type: 'json', o: { limit: string }) => unknown }) {
  // A proposal may carry whole Markdown files (up to 1 MiB each, D-036).
  app.useBodyParser?.('json', { limit: '4mb' });
  app.setGlobalPrefix('api');
  // The UI on GitHub Pages calls this localhost API; Chrome's Private/Local Network Access needs this header.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.headers['access-control-request-private-network']) res.setHeader('Access-Control-Allow-Private-Network', 'true');
    next();
  });
  // Refuse forged cross-site requests and rebinding before anything else runs (D-018).
  const hosts = allowedHosts();
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'OPTIONS') return next();
    const denied = checkRequest({ method: req.method, host: req.headers.host, origin: req.headers.origin, contentType: req.headers['content-type'] }, config.corsOrigins, hosts);
    if (denied) return res.status(denied.status).json({ statusCode: denied.status, message: denied.message });
    next();
  });
  // Who each request acts as (D-044): the .env owner locally; with sign-in on, the signed-in person,
  // and every route but /api/auth/* answers 401 without a session.
  const auth = app.get(AuthService);
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (config.auth === 'env-token') return runAs({ login: config.owner!, token: config.githubToken! }, next);
    if (req.method === 'OPTIONS' || req.path.startsWith('/api/auth/')) return next();
    auth.userFor(req.headers.cookie).then(
      (user) => (user ? runAs(user, next) : res.status(401).json({ statusCode: 401, message: 'Sign in with GitHub' })),
      next,
    );
  });
  app.enableCors({ origin: config.corsOrigins, methods: ['GET', 'POST'], credentials: true });
}
