---
id: "D-020"
title: "The UI is served on decisions.sdlc-experts.com (GitHub Pages custom domain)"
status: "Superseded"
status_note: null
date: "2026-12-06"
stage: null
supersedes: ["D-013"]
superseded_by: ["D-043"]
tags: ["hosting", "dns"]
---

# D-020 — decisions.sdlc-experts.com · Decided

Context: Noam asked to add DNS in GoDaddy for `decisions.sdlc-experts.com`. D-013 had deferred a custom domain (then `decisions.noamyg.com`) to Phase 2. The repo has since moved to sdlc-experts (D-019). Noam's request brings the domain part of M2 forward; GitHub sign-in stays in M2.

- **DNS (GoDaddy, sdlc-experts.com):** `CNAME decisions → sdlc-experts.github.io`. This follows the pattern `www` already uses for the org site.
- **GitHub Pages:** the custom domain is set on the `sdlc-experts/decisions` Pages site, with HTTPS enforced once GitHub has issued the certificate. Pages deploys through Actions, so no `CNAME` file is needed in the build.
- **Build:** the UI is built with `--base-href /`, because it now lives at the root of its own host. The old `sdlc-experts.github.io/decisions/` URL redirects there.
- **Local API:** `https://decisions.sdlc-experts.com` is added to the allowed origins (CORS and the request guard, D-018). The github.io origin stays allowed for the redirect window.
- **The domain serves the static UI only.** The API is hosted separately ([D-039](D-039-architecture-nestjs-on-aws-lambda-behind-api-gateway.md)).
- **Follow-up:** verify `sdlc-experts.com` in the org's GitHub settings (a TXT record), so no one else can claim subdomains of it on GitHub Pages.

## Updates

### github.io origin removed (2026-12-06)
The redirect window is over: the github.io origin is no longer allowed by the local API ([D-021](D-021-security-hardening-after-the-secrets-audit.md)).

### Domain renamed (2026-12-08)
The UI moves to `lens.sdlc-experts.com` and `decisions.sdlc-experts.com` is dropped as an allowed origin ([D-031](D-031-the-app-is-renamed-lens.md)).

- 2026-12-08: **Superseded by [D-043](D-043-one-domain-cloudfront-serves-the-ui-and-api.md).** Noam: "lens frontend should move. deployed to s3 + cloudfront." The domain stays `lens.sdlc-experts.com`; from M8 it points to CloudFront instead of Pages. Pages keeps serving it until then.
