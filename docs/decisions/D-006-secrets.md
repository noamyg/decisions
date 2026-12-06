---
id: "D-006"
title: "Secrets: never committed, printed, logged or mentioned; .env is local and git-ignored"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["security", "secrets"]
---

# D-006 — Secrets · Decided

Never commit, print, log or mention an API key, token or password in code, docs, commits, PRs or chat.
- Local development reads secrets from a git-ignored `.env`; `.env.example` lists the names only and is kept current.
- Secret inputs in any UI are password fields; logs never contain secrets.
- Hosted runtimes read secrets from the platform's secret store, never from the repo.
- Secret scanning (e.g. gitleaks) runs in CI with the quality gate (D-004).
