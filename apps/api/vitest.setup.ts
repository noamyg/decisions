/**
 * Tests never use a real token: made-up values let config.ts load with no .env (as in CI), and keep a
 * developer's own GITHUB_TOKEN out of the tests. A spec that needs other settings sets them itself.
 */
process.env.GITHUB_TOKEN = 'made-up-test-token';
process.env.GITHUB_OWNER = 'made-up-owner';
