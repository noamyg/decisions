/**
 * Fail closed (D-044): a wrong setting stops the server, it never opens the data. Env-token mode acts as
 * the owner's own token with no sign-in, so it may only listen on this machine and never in Lambda.
 */
export function startupProblem(opts: { auth: 'env-token' | 'github'; host: string; lambda: boolean; store?: 'memory' | 'dynamodb' }): string | null {
  // Lambda runs many short-lived copies: sessions kept in one copy's memory would vanish (D-042).
  if (opts.lambda && opts.store !== 'dynamodb') return 'In AWS Lambda sessions must live in DynamoDB: set LENS_STORE=dynamodb';
  if (opts.auth === 'github') return null;
  if (opts.lambda) return 'LENS_AUTH=env-token never runs in AWS Lambda: set LENS_AUTH=github';
  if (!isLoopback(opts.host)) return `LENS_AUTH=env-token listens only on 127.0.0.1, ::1 or localhost, not ${opts.host}: set LENS_AUTH=github`;
  return null;
}

export function isLoopback(host: string): boolean {
  const h = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h === '::1' || /^127(?:\.\d{1,3}){3}$/.test(h);
}
