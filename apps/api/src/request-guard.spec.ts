import { checkRequest } from './request-guard.js';
import { executeApiHost } from './setup.js';

const allowed = ['http://localhost:4200', 'https://lens.sdlc-experts.com'];
const base = { method: 'GET', host: 'localhost:3000', origin: undefined, contentType: undefined };

const hosts = ['localhost:3000', '127.0.0.1:3000', '[::1]:3000'];

describe('checkRequest', () => {
  it('lets same-machine tools (no Origin) and the allowed UIs through', () => {
    expect(checkRequest(base, allowed, hosts)).toBeNull();
    expect(checkRequest({ ...base, origin: 'https://lens.sdlc-experts.com' }, allowed, hosts)).toBeNull();
    expect(checkRequest({ ...base, host: '127.0.0.1:3000', origin: 'http://localhost:4200' }, allowed, hosts)).toBeNull();
    expect(checkRequest({ ...base, method: 'POST', origin: 'https://lens.sdlc-experts.com', contentType: 'application/json; charset=utf-8' }, allowed, hosts)).toBeNull();
  });

  // Regression: a form post from another site reached the status handler (CSRF).
  it('refuses a cross-site form post', () => {
    const r = checkRequest({ method: 'POST', host: 'localhost:3000', origin: 'https://evil.example', contentType: 'application/x-www-form-urlencoded' }, allowed, hosts);
    expect(r?.status).toBe(403);
  });

  it('refuses non-JSON POST bodies even without an Origin', () => {
    expect(checkRequest({ ...base, method: 'POST', contentType: 'text/plain' }, allowed, hosts)?.status).toBe(415);
  });

  // Regression: any Host header was accepted (DNS rebinding could read repo data).
  it('refuses requests addressed to another host name', () => {
    expect(checkRequest({ ...base, host: 'evil.example:3000' }, allowed, hosts)?.status).toBe(403);
    expect(checkRequest({ ...base, host: undefined }, allowed, hosts)?.status).toBe(403);
  });

  // Regression: the org-wide Pages origin was trusted, so any sdlc-experts Pages site could call the API (D-021).
  it('refuses the shared github.io Pages origin', () => {
    expect(checkRequest({ ...base, origin: 'https://sdlc-experts.github.io' }, allowed, hosts)?.status).toBe(403);
  });

  it('refuses reads from origins that are not allowed', () => {
    expect(checkRequest({ ...base, origin: 'https://evil.example' }, allowed, hosts)?.status).toBe(403);
  });

  it('in Lambda, accepts API Gateway hosts in its own region only', () => {
    const lambdaHosts = [...hosts, executeApiHost('eu-north-1')];
    expect(checkRequest({ ...base, host: 'abc123def.execute-api.eu-north-1.amazonaws.com' }, allowed, lambdaHosts)).toBeNull();
    expect(checkRequest({ ...base, host: 'abc123def.execute-api.us-east-1.amazonaws.com' }, allowed, lambdaHosts)?.status).toBe(403);
    expect(checkRequest({ ...base, host: 'abc.execute-api.eu-north-1.amazonaws.com.evil.example' }, allowed, lambdaHosts)?.status).toBe(403);
    expect(checkRequest({ ...base, host: 'evil.example' }, allowed, lambdaHosts)?.status).toBe(403);
  });
});
