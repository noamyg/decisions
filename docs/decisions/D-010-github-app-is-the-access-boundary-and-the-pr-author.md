---
id: "D-010"
title: "The GitHub App is the access boundary and the PR author"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
tags: ["github", "security"]
---

# D-010 — GitHub App as access boundary and PR author · Decided

Context: Lens must say when a repo doesn't give it permission, and every change it makes must be a PR "in the name of the GitHub App".

- **Decided:** a private GitHub App, `decisions-lens-noamyg`, created via the manifest flow (`scripts/create-github-app.mjs`), so its credentials went straight to `apps/api/.env` and never through chat. Permissions: metadata read, contents write, pull requests write; no webhooks.
- A repo counts as **accessible** only when the App's installation includes it. Reads use the owner token; **writes (branch, commit, PR) use the App installation token**, so GitHub shows the PR as opened by the app bot.
- A status PR is one commit built with the Git Data API: the decision file's `status:` line, plus that row's status cell in `DECISIONS.md` when the index exists. The branch is `decisions/<id>-<status>-<stamp>`.
- **Rejected:** committing directly to the default branch; changing other front matter such as `superseded_by` (out of scope).
- **Guard:** a decision with `superseded_by` cannot move off `Superseded`, because the logs' own validator would reject that.

## Updates

### Every Lens change is an app-authored PR (2026-12-08)
The status PR is generalised into the two kinds of change Lens may make in a repository, both app-authored PRs touching `.md` files only ([D-034](D-034-lens-changes-a-repository-only-by-two-kinds-of-md-only-pull-request.md)). The hosted API (M8) needs no webhooks: caches stay correct by blob SHA and ETag ([D-039](D-039-architecture-nestjs-on-aws-lambda-behind-api-gateway.md)).

### App renamed (2026-12-08)
The App is renamed `lens-noamyg` ([D-031](D-031-the-app-is-renamed-lens.md)). Its id, key and installations are unchanged; the slug and the bot login change.
