---
id: "D-009"
title: "Phase 1 auth is the owner's env token; GitHub sign-in is Phase 2"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
tags: ["auth", "scope"]
---

# D-009 — Owner env token now, GitHub sign-in later · Decided

Context: the original ask was GitHub sign-in on `decisions.noamyg.com`. Mid-build Noam narrowed it: "build it strictly for noamyg github … env file holding whatever needed", with GitHub auth as a milestone for the next phase.

- **Decided:** the API reads `GITHUB_TOKEN` and `GITHUB_OWNER` from `apps/api/.env.local` (git-ignored) and acts as that owner. The UI has no sign-in.
- **Rejected for now:** OAuth sign-in through the App. The App was created with a client id, a client secret and a callback URL, so Phase 2 can add it without recreating anything.
- **Consequences:** anyone who can reach the local API acts as noamyg. Acceptable because it binds to `127.0.0.1` only. Revisit in M2.

## Updates
- 2026-12-08: **Kept for local runs only.** Hosted Lens requires GitHub sign-in before it serves `/api` ([D-044](D-044-the-hosted-lens-requires-github-sign-in-before-it-serves-api.md)), and the API refuses the env token anywhere but `127.0.0.1`.
