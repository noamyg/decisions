/**
 * Request guard for the localhost API (D-018). It is reachable from any page the owner's browser
 * opens, so CORS alone is not enough:
 * - Host must be localhost / 127.0.0.1 on our port, or the host Lens is served on (blocks DNS rebinding).
 * - A cross-origin request must come from an allowed origin. Browsers send Origin on every
 *   cross-origin POST, so a forged form post from another site is refused before it reaches a handler.
 * - POST bodies must be JSON. That forces a CORS preflight, so "simple" form posts cannot be used.
 */
export interface GuardInput {
  method: string;
  host: string | undefined;
  origin: string | undefined;
  contentType: string | undefined;
}

export interface GuardResult {
  status: number;
  message: string;
}

export function checkRequest(req: GuardInput, allowedOrigins: string[], okHosts: (string | RegExp)[]): GuardResult | null {
  const host = req.host?.toLowerCase();
  if (!host || !okHosts.some((h) => (typeof h === 'string' ? h === host : h.test(host)))) {
    return { status: 403, message: 'Requests must be addressed to localhost' };
  }
  if (req.origin && !allowedOrigins.includes(req.origin)) {
    return { status: 403, message: 'Origin not allowed' };
  }
  if (req.method === 'POST' && !/^application\/json\b/i.test(req.contentType ?? '')) {
    return { status: 415, message: 'POST bodies must be application/json' };
  }
  return null;
}
