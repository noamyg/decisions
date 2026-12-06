import { checkRequest } from './request-guard.js';

const allowed = ['http://localhost:4200', 'https://decisions.sdlc-experts.com'];
const base = { method: 'GET', host: 'localhost:3000', origin: undefined, contentType: undefined };

describe('checkRequest', () => {
  it('lets same-machine tools (no Origin) and the allowed UIs through', () => {
    expect(checkRequest(base, allowed, 3000)).toBeNull();
    expect(checkRequest({ ...base, origin: 'https://decisions.sdlc-experts.com' }, allowed, 3000)).toBeNull();
    expect(checkRequest({ ...base, host: '127.0.0.1:3000', origin: 'http://localhost:4200' }, allowed, 3000)).toBeNull();
    expect(checkRequest({ ...base, method: 'POST', origin: 'https://decisions.sdlc-experts.com', contentType: 'application/json; charset=utf-8' }, allowed, 3000)).toBeNull();
  });

  // Regression: a form post from another site reached the status handler (CSRF).
  it('refuses a cross-site form post', () => {
    const r = checkRequest({ method: 'POST', host: 'localhost:3000', origin: 'https://evil.example', contentType: 'application/x-www-form-urlencoded' }, allowed, 3000);
    expect(r?.status).toBe(403);
  });

  it('refuses non-JSON POST bodies even without an Origin', () => {
    expect(checkRequest({ ...base, method: 'POST', contentType: 'text/plain' }, allowed, 3000)?.status).toBe(415);
  });

  // Regression: any Host header was accepted (DNS rebinding could read repo data).
  it('refuses requests addressed to another host name', () => {
    expect(checkRequest({ ...base, host: 'evil.example:3000' }, allowed, 3000)?.status).toBe(403);
    expect(checkRequest({ ...base, host: undefined }, allowed, 3000)?.status).toBe(403);
  });

  // Regression: the org-wide Pages origin was trusted, so any sdlc-experts Pages site could call the API (D-021).
  it('refuses the shared github.io Pages origin', () => {
    expect(checkRequest({ ...base, origin: 'https://sdlc-experts.github.io' }, allowed, 3000)?.status).toBe(403);
  });

  it('refuses reads from origins that are not allowed', () => {
    expect(checkRequest({ ...base, origin: 'https://evil.example' }, allowed, 3000)?.status).toBe(403);
  });
});
