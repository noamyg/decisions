import { AsyncLocalStorage } from 'node:async_hooks';
import { UnauthorizedException } from '@nestjs/common';

/** The person a request acts as: the signed-in GitHub user, or the `.env` owner in env-token mode (D-044). */
export interface RequestUser {
  login: string;
  /** Their GitHub token. Never log, return or serialise it (D-006). */
  token: string;
}

const storage = new AsyncLocalStorage<RequestUser>();

/** Runs `fn` (and everything it awaits) as `user`. */
export function runAs<T>(user: RequestUser, fn: () => T): T {
  return storage.run(user, fn);
}

/** The person the current request acts as. Outside a request there is none, and GitHub is never called. */
export function currentUser(): RequestUser {
  const user = storage.getStore();
  if (!user) throw new UnauthorizedException('Sign in with GitHub');
  return user;
}
