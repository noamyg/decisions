---
id: "D-014"
title: "Initial commit and push to main were authorised to publish GitHub Pages"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["git", "process"]
---

# D-014 — Initial push to publish Pages · Decided

Context: D-005 says no commit or push until Noam says so. Noam's request was to "publish the frontend on GitHub Pages" and to "do whatever you need" so that a working site exists by the end of the session. That requires a public `noamyg/decisions` repository and a push.

- **Decided:** the initial commit goes to `main`, together with a Pages workflow that builds `apps/web` and deploys it. After this, the D-005 flow applies: `feat/*` branches and PRs into `main`. The only exceptions are the app-authored status PRs (D-010).
- **Secrets check before pushing:** `.env*`, `apps/api/secrets/` and `*.pem` are git-ignored, and `git ls-files` is checked for them before the push.
