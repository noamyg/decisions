---
id: "D-010"
title: "The GitHub App is the access boundary and the PR author"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["github", "security"]
---

# D-010 — GitHub App as access boundary and PR author · Decided

Context: the brief needs "if a repo doesn't have app permission, say so", and status changes must be PRs "in the name of the GitHub App".

- **Decided:** a private GitHub App, `decisions-lens-noamyg`, created via the manifest flow (`scripts/create-github-app.mjs`), so its credentials went straight to `apps/api/.env` and never through chat. Permissions: metadata read, contents write, pull requests write; no webhooks.
- A repo counts as **accessible** only when the App's installation includes it. Reads use the owner token; **writes (branch, commit, PR) use the App installation token**, so GitHub shows the PR as opened by the app bot.
- A status PR is one commit built with the Git Data API: the decision file's `status:` line, plus that row's status cell in `DECISIONS.md` when the index exists (brief #2). The branch is `decisions/<id>-<status>-<stamp>`.
- **Rejected:** committing directly to the default branch (brief #2); changing other front matter such as `superseded_by` (out of scope).
- **Guard:** a decision with `superseded_by` cannot move off `Superseded`, because the logs' own validator would reject that.

## Updates

### App renamed (2026-12-08)
The App is renamed `lens-noamyg` ([D-031](D-031-the-app-is-renamed-lens.md)). Its id, key and installations are unchanged; the slug and the bot login change.
