---
id: "D-018"
title: "The localhost API refuses cross-site and DNS-rebinding requests: Host check, Origin allow-list, JSON-only POSTs"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
tags: ["security", "api"]
---

# D-018 — Guard the localhost API against other websites · Decided

Context: Noam asked whether publishing the UI means everyone can see his repos and open PRs in them. Other people can't: the API binds to `127.0.0.1`, so the Pages site reaches only the visitor's own machine, where no API runs. But the API is reachable from **any page Noam's own browser opens** while it runs, and two probes showed real holes:

- **CSRF:** a plain `application/x-www-form-urlencoded` POST with `Origin: https://evil.example` reached the status-change handler. A malicious page could have opened status PRs as the GitHub App.
- **DNS rebinding:** any `Host` header was accepted, so a rebinding page could have read repo and decision data.

## Decision
A request guard runs before every handler (`apps/api/src/request-guard.ts`, unit-tested):

1. `Host` must be `localhost`, `127.0.0.1` or `[::1]` on the API port. Otherwise 403.
2. If an `Origin` header is present, it must be on `FRONTEND_ORIGINS` (`http://localhost:4200`, `https://noamyg.github.io`). Otherwise 403. Same-machine tools that send no Origin (curl, scripts) still work.
3. POSTs must be `application/json`. Otherwise 415. That forces a CORS preflight, which only allowed origins pass.

CORS preflights still answer allowed origins, including Private Network Access.

## Rejected
- **Relying on CORS alone.** CORS hides responses but does not stop "simple" requests from running.
- **Relying on Chrome's local network access prompt.** Not every browser has it, and a hurried click allows it.
- **A pairing secret between UI and API.** Stronger, but it overlaps with M2 (GitHub sign-in), which replaces the env token and adds per-user auth.

## Consequences
- Every page on `https://noamyg.github.io` shares one origin, so any of Noam's own Pages projects is trusted. Acceptable while all of them are his. M2 auth removes this.
- Regression tests cover the forged form post, rebinding, a foreign-origin read and non-JSON POSTs.

## Updates

### Allowed origin changed (2026-12-06)
The allowed Pages origin is now `https://sdlc-experts.github.io` ([D-019](D-019-repository-moves-to-the-sdlc-experts-organization.md)). The shared-origin caveat now applies to every Pages site in the sdlc-experts organization, not to Noam's personal ones.

### Shared Pages origin removed (2026-12-06)
`https://sdlc-experts.github.io` is no longer allowed ([D-021](D-021-security-hardening-after-the-secrets-audit.md)). The allowed origins are `http://localhost:4200` and `https://decisions.sdlc-experts.com`, which serves only this UI, so the shared-origin caveat no longer applies.

### The hosted API (2026-12-08)
These checks protect the API while it runs on a developer's machine, and stay for local development. The hosted API ([D-039](D-039-architecture-nestjs-on-aws-lambda-behind-api-gateway.md)) keeps the Origin allow-list and JSON-only POSTs, checks `Host` against its own domain, and adds per-user GitHub sign-in (M2) instead of acting on an env token.
