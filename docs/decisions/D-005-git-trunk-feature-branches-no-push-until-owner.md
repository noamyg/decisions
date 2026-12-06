---
id: "D-005"
title: "Git: main is trunk; work on feat/*, bugfix/*, hotfix/*, release/*, chore/*; never commit or push until the owner says"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["process", "git"]
---

# D-005 — Git workflow · Decided

- `main` holds releasable code. After the **initial** commit, work on `feat/*`, `bugfix/*`, `hotfix/*`, `release/*` or `chore/*` branches and open a PR into `main`. Never commit straight to `main` after the initial commit.
- **Claude never commits or pushes until Noam says so.** An explicit instruction in the session is the authorization, for that action only.
- The rule limits acting, not asking: at the end of a change, Claude offers the commit / PR as the next step.
