---
id: "D-044"
title: "The hosted Lens requires GitHub sign-in before it serves /api; local Lens runs on the .env token"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["security", "auth", "hosting"]
---

# D-044 — Sign-in before /api goes live · Decided

Noam: "right now the front goes to localhost, so my data is safe. But when we deploy and switch to /api, everybody would be able to see my repos. that's bad, don't let that happen. before moving from localhost to /api, we need to implement github auth." And: "running lens locally takes the github auth from .env so it doesn't need auth. but in deployed environment, it first needs to go to github auth."

- **Decided:**
  - **Local** (the API on `127.0.0.1`, [D-018](D-018-localhost-api-refuses-cross-site-and-rebinding-requests.md)) keeps acting as the `.env` token ([D-009](D-009-phase-1-auth-is-the-owners-env-token-github-sign-in-is-phase-2.md)), with no sign-in.
  - **Deployed:** every `/api` route except the sign-in routes answers `401` until the visitor has signed in with GitHub. Each request then acts as that GitHub user, so a visitor sees only what GitHub already lets them see. Mechanism: [D-045](D-045-sign-in-is-github-app-oauth-run-by-the-api-no-auth0.md).
- **Order (enforced in the plan):** the UI does not switch from localhost to `/api`, and the hosted API does not go live, until sign-in (M2) is done and verified. M8 depends on M2.
- **Fail closed:**
  - The mode is one setting, `LENS_AUTH=env-token | github`.
  - The API refuses to start in `env-token` mode unless it is bound to `127.0.0.1` and not running in Lambda.
  - The deploy never passes `GITHUB_TOKEN` and always sets `github`.
  - A wrong setting stops the server. It never opens the data.
