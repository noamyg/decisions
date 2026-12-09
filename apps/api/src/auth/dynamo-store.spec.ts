import { DynamoStore } from './dynamo-store.js';
import { signV4 } from './sigv4.js';

describe('signV4', () => {
  it("matches AWS's published SigV4 test vector (get-vanilla)", () => {
    // From AWS's Signature Version 4 test suite; the credentials are AWS's own documented example values.
    const headers = signV4({
      method: 'GET',
      url: new URL('https://example.amazonaws.com/'),
      region: 'us-east-1',
      service: 'service',
      headers: {},
      body: '',
      credentials: { accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY' },
      now: new Date('2015-08-30T12:36:00Z'),
    });
    expect(headers.authorization).toBe(
      'AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=host;x-amz-date, Signature=5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31',
    );
    expect(headers['x-amz-date']).toBe('20150830T123600Z');
  });

  it('signs the session token when there is one', () => {
    const headers = signV4({
      method: 'POST',
      url: new URL('https://dynamodb.eu-west-1.amazonaws.com/'),
      region: 'eu-west-1',
      service: 'dynamodb',
      headers: { 'x-amz-target': 'DynamoDB_20120810.GetItem' },
      body: '{}',
      credentials: { accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'made-up', sessionToken: 'made-up-session' },
    });
    expect(headers['x-amz-security-token']).toBe('made-up-session');
    expect(headers.authorization).toContain('SignedHeaders=host;x-amz-date;x-amz-security-token;x-amz-target,');
  });
});

/** A made-up DynamoDB: one table in a Map, speaking the JSON protocol, recording each call. */
function fakeDynamo() {
  const items = new Map<string, Record<string, unknown>>();
  const calls: { target: string; body: any; auth: string }[] = [];
  const f = (async (_url: URL, init: { headers: Record<string, string>; body: string }) => {
    const target = init.headers['x-amz-target'].split('.')[1];
    const body = JSON.parse(init.body);
    calls.push({ target, body, auth: init.headers.authorization });
    const id = body.Key ? `${body.Key.pk.S}|${body.Key.sk.S}` : `${body.Item.pk.S}|${body.Item.sk.S}`;
    if (body.TableName !== 'lens') return new Response(JSON.stringify({ __type: 'com.amazonaws.dynamodb.v20120810#ResourceNotFoundException', message: 'no table' }), { status: 400 });
    if (target === 'PutItem') items.set(id, body.Item);
    if (target === 'DeleteItem') items.delete(id);
    return new Response(JSON.stringify(target === 'GetItem' && items.has(id) ? { Item: items.get(id) } : {}), { status: 200 });
  }) as unknown as typeof fetch;
  return { f, items, calls };
}

describe('DynamoStore (D-042)', () => {
  const creds = () => ({ accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'made-up' });

  it('puts, gets and deletes JSON values under pk/sk, with the expiry in epoch seconds for TTL', async () => {
    const db = fakeDynamo();
    const store = new DynamoStore({ table: 'lens', region: 'eu-west-1' }, creds, db.f);
    await store.put('session#abc', { login: 'alice', n: 1 }, Date.parse('2030-01-01T00:00:00.500Z'));
    expect(db.calls[0].body.Item).toEqual({ pk: { S: 'session#abc' }, sk: { S: 'item' }, value: { S: '{"login":"alice","n":1}' }, expires: { N: '1893456001' } });
    expect(db.calls[0].auth).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/\d{8}\/eu-west-1\/dynamodb\/aws4_request/);
    expect(await store.get('session#abc')).toEqual({ login: 'alice', n: 1 });
    expect(db.calls[1].body.ConsistentRead).toBe(true);
    await store.delete('session#abc');
    expect(await store.get('session#abc')).toBeNull();
  });

  it('never returns an item past its expiry, even before TTL deletes it', async () => {
    const db = fakeDynamo();
    let now = Date.parse('2030-01-01T00:00:00Z');
    const store = new DynamoStore({ table: 'lens', region: 'eu-west-1' }, creds, db.f, () => now);
    await store.put('k', 'v', now + 60_000);
    expect(await store.get('k')).toBe('v');
    now += 60_000;
    expect(await store.get('k')).toBeNull();
  });

  it('fails with the error type only, and without credentials', async () => {
    const db = fakeDynamo();
    await expect(new DynamoStore({ table: 'missing', region: 'eu-west-1' }, creds, db.f).get('k')).rejects.toThrow('DynamoDB GetItem failed: ResourceNotFoundException');
    await expect(new DynamoStore({ table: 'lens', region: 'eu-west-1' }, () => null, db.f).get('k')).rejects.toThrow('No AWS credentials');
  });
});
