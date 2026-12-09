import { DynamoStore } from './dynamo-store.js';
import { randomId } from './seal.js';

/**
 * Against a real table, only when LENS_LIVE_TABLE is set (with AWS_REGION and AWS credentials in the
 * environment). Skipped in CI and in normal runs. Writes one made-up item and deletes it.
 */
const table = process.env.LENS_LIVE_TABLE;

describe.skipIf(!table)('DynamoStore on a real table', () => {
  it('puts, gets, hides an expired item, and deletes', async () => {
    const store = new DynamoStore({ table: table!, region: process.env.AWS_REGION ?? 'eu-north-1' });
    const key = `test#${randomId(8)}`;
    await store.put(key, { made: 'up' }, Date.now() + 60_000);
    expect(await store.get(key)).toEqual({ made: 'up' });
    await store.put(key, { made: 'up' }, Date.now() - 1_000);
    expect(await store.get(key)).toBeNull();
    await store.delete(key);
    expect(await store.get(key)).toBeNull();
  });
});
