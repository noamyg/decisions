---
id: "D-008"
title: "Stack: Angular UI on GitHub Pages, NestJS API on localhost"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["stack", "hosting"]
---

# D-008 — Stack · Decided

Context: Noam asked for the latest Angular with best practices, a NestJS backend, and nothing on AWS yet. The frontend goes to GitHub Pages, and the server stays on localhost.

- **Decided:** `apps/web` is Angular 22 (standalone, signals, zoneless, OnPush) and is published to GitHub Pages at `https://noamyg.github.io/decisions/`. `apps/api` is NestJS 12 and listens on `127.0.0.1:3000`. The browser calls the API directly, with CORS limited to `localhost:4200` and `noamyg.github.io`, and the API answers Chrome's Private Network Access preflight.
- **Rejected:** serving the UI from the API (Noam asked for Pages); a hosted API (brief #3).
- **Consequences:** the published site works only on a machine where the API is running. The UI says so plainly when the API is offline.

## Updates

### Moved to sdlc-experts (2026-12-06)
The repository moved to `sdlc-experts/decisions`, and the UI is now served at `https://sdlc-experts.github.io/decisions/`. CORS allows `http://localhost:4200` and `https://sdlc-experts.github.io`. See [D-019](D-019-repository-moves-to-the-sdlc-experts-organization.md).
