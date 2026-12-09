import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';

/**
 * AES-256-GCM for the tokens a session keeps and for the short-lived sign-in cookie (D-045). The key is
 * derived from SESSION_SECRET, separately for each purpose, so one sealed value can't stand in for another.
 */
export class Sealer {
  private readonly key: Buffer;

  constructor(secret: string, purpose: string) {
    if (secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
    this.key = Buffer.from(hkdfSync('sha256', secret, 'lens', purpose, 32));
  }

  seal(text: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
  }

  /** The text, or null when the value was not sealed by this key or was changed. */
  open(sealed: string): string | null {
    try {
      const raw = Buffer.from(sealed, 'base64url');
      if (raw.length < 29) return null;
      const decipher = createDecipheriv('aes-256-gcm', this.key, raw.subarray(0, 12));
      decipher.setAuthTag(raw.subarray(12, 28));
      return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
    } catch {
      return null;
    }
  }
}

/** A random, URL-safe secret: session IDs, OAuth state, PKCE verifiers. */
export function randomId(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** Sessions are stored under a hash of their ID, so the table never holds a working cookie. */
export function hashId(id: string): string {
  return createHash('sha256').update(id).digest('base64url');
}

/** The PKCE S256 challenge for a verifier (RFC 7636). */
export function pkceChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}
