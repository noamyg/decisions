---
id: "D-008"
title: "Stack: Angular UI, NestJS API"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
tags: ["stack", "hosting"]
---

# D-008 — Stack · Decided

Context: Noam asked for the latest Angular with best practices and a NestJS backend.

- **Decided:** `apps/web` is Angular 22 (standalone, signals, zoneless, OnPush), published as a static site. `apps/api` is NestJS 12 on Node. The browser calls the API directly, with CORS limited to the UI's origins.
- **Where they run:** the UI on GitHub Pages until M8, then on S3 + CloudFront at the same domain as the API ([D-043](D-043-one-domain-cloudfront-serves-the-ui-and-api.md)). The API on `127.0.0.1:3000` for development, and on AWS in the sdlc-experts project for everyone else ([D-032](D-032-aws-deployment-target-is-the-sdlc-experts-project.md), [D-039](D-039-architecture-nestjs-on-aws-lambda-behind-api-gateway.md)). The same Nest app runs in both places, unchanged.
- **Rejected:** serving the UI from the API (Noam asked for Pages).

## Updates

### Moved to sdlc-experts (2026-12-06)
The repository moved to `sdlc-experts/decisions`, then was renamed `sdlc-experts/lens` ([D-019](D-019-repository-moves-to-the-sdlc-experts-organization.md), [D-031](D-031-the-app-is-renamed-lens.md)).
