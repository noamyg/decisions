---
id: "D-021"
title: "Security hardening after the secrets audit: the shared github.io origin is dropped, the app setup script is localhost-only"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["security", "api"]
---

# D-021 — Hardening after the secrets audit · Decided

Context: Noam asked for a full security check of the repo, which is public. The audit found no exposed secret: the real local values were matched against tracked files, every commit on every ref, the build output and the PRs and comments on GitHub, with no hit. It did find four gaps in the code, and Noam asked to fix them.

## Decision
1. **`https://sdlc-experts.github.io` is no longer an allowed origin.** Every Pages site in the sdlc-experts organization shares that origin, so any of them could call the local API, read private repo names and decision text, and open status PRs (the caveat noted in D-018). The UI is served on `https://decisions.sdlc-experts.com` (D-020), and the old github.io URL redirects there, so the origin is not needed. Allowed origins are now `http://localhost:4200` and `https://decisions.sdlc-experts.com`, in the default in `config.ts`, in `.env.example` and in what the setup script writes.
2. **`scripts/create-github-app.mjs` listens on `127.0.0.1` only and checks a one-time `state`.** It used to listen on every network interface and accept any `/done?code=…`, so another device on the network, or another page in the browser, could have replaced `apps/api/.env` and the App key with a different app's credentials while the script ran.
3. **Owner and repository names made only of dots are refused.** `.` and `..` passed the name check and would have been resolved as path segments in the GitHub API URL. The allowed-owner and app-access checks already stopped any use of it; this closes it at the input. The patterns moved to `apps/api/src/params.ts` so they can be tested.
4. **`.claude/settings.local.json` is git-ignored**, so local tool settings cannot be committed by accident.

Regression tests cover the refused github.io origin and the dot-only names.

## Rejected
- **Keeping the github.io origin until GitHub sign-in (M2).** The redirect window D-020 kept it for is over, and the exposure grows with every Pages site the organization adds.

## Consequences
- A local `apps/api/.env` written before this change still lists the github.io origin in `FRONTEND_ORIGINS`, and that value overrides the default. Noam's own file was updated with this change.
- Left to Noam, because they are GitHub settings and not code: turn on secret scanning and push protection for the repository, and protect `main`.
