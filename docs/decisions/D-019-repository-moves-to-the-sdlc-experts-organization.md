---
id: "D-019"
title: "The repository moves to the sdlc-experts organization; the UI is served from sdlc-experts.github.io"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["hosting", "github"]
---

# D-019 — Move to sdlc-experts · Decided

Context: Noam asked to move the repository from his personal account to the `sdlc-experts` organization, which he administers.

- **Decided:** the repo is `sdlc-experts/decisions` (transferred with history, PRs, Pages settings and the `github-pages` environment). The UI is served at `https://sdlc-experts.github.io/decisions/`. The base href is unchanged (`/decisions/`), so no build change was needed.
- **The API's allowed origins** (D-018) are `http://localhost:4200` and `https://sdlc-experts.github.io`. `https://noamyg.github.io` is no longer trusted, so Noam's personal Pages sites can no longer reach the local API.
- **GitHub App:** `decisions-lens-noamyg` was already installed on `sdlc-experts` for all repositories, so status PRs on this repo keep working without a new installation.
- **Unchanged:** the API still acts as noamyg through the env token (D-009), and still lists noamyg's repos and his organizations' repos (D-016).
- **Consequences:** `https://noamyg.github.io/decisions/` stops working. GitHub redirects the old repo URLs and git remotes, but not project Pages sites. Local clones should point `origin` at `https://github.com/sdlc-experts/decisions.git`.

## Updates

### Repository renamed (2026-12-08)
The repo is now `sdlc-experts/lens` ([D-031](D-031-the-app-is-renamed-lens.md)).
