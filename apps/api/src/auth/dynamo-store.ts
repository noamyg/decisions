import { envCredentials, signV4, type AwsCredentials } from './sigv4.js';
import type { Store } from './store.js';

export interface DynamoSettings {
  table: string;
  region: string;
  /** DynamoDB's own endpoint unless set (for example DynamoDB Local). */
  endpoint?: string;
}

export class DynamoError extends Error {}

/**
 * The `Store` in Lens's one DynamoDB table (D-042): items keyed by `pk`/`sk`, the value as JSON, and
 * `expires` in epoch seconds for the table's TTL. TTL deletes late, so expired items are also never
 * returned. Plain HTTPS with SigV4: no AWS SDK (D-004).
 */
export class DynamoStore implements Store {
  private readonly url: URL;

  constructor(
    private readonly s: DynamoSettings,
    private readonly credentials: () => AwsCredentials | null = envCredentials,
    private readonly f: typeof fetch = (...a) => fetch(...a),
    private readonly now: () => number = Date.now,
  ) {
    this.url = new URL(s.endpoint ?? `https://dynamodb.${s.region}.amazonaws.com/`);
  }

  private key(key: string) {
    return { pk: { S: key }, sk: { S: 'item' } };
  }

  private async call<T>(action: 'GetItem' | 'PutItem' | 'DeleteItem', input: object): Promise<T> {
    const credentials = this.credentials();
    if (!credentials) throw new DynamoError('No AWS credentials for the session table');
    const body = JSON.stringify({ TableName: this.s.table, ...input });
    const headers = signV4({
      method: 'POST',
      url: this.url,
      region: this.s.region,
      service: 'dynamodb',
      headers: { 'content-type': 'application/x-amz-json-1.0', 'x-amz-target': `DynamoDB_20120810.${action}` },
      body,
      credentials,
    });
    delete headers.host; // fetch sets it
    const res = await this.f(this.url, { method: 'POST', headers, body });
    const text = await res.text();
    if (!res.ok) {
      // AWS names the error type; the message may echo request details, so only the type is kept.
      const type = (JSON.parse(text || '{}') as { __type?: string }).__type?.split('#').pop() ?? `HTTP ${res.status}`;
      throw new DynamoError(`DynamoDB ${action} failed: ${type}`);
    }
    return JSON.parse(text || '{}') as T;
  }

  async get<T>(key: string): Promise<T | null> {
    const out = await this.call<{ Item?: { value?: { S: string }; expires?: { N: string } } }>('GetItem', { Key: this.key(key), ConsistentRead: true });
    const item = out.Item;
    if (!item?.value) return null;
    if (item.expires && Number(item.expires.N) * 1000 <= this.now()) return null;
    return JSON.parse(item.value.S) as T;
  }

  async put<T>(key: string, value: T, expires: number): Promise<void> {
    await this.call('PutItem', { Item: { ...this.key(key), value: { S: JSON.stringify(value) }, expires: { N: String(Math.ceil(expires / 1000)) } } });
  }

  async delete(key: string): Promise<void> {
    await this.call('DeleteItem', { Key: this.key(key) });
  }
}
