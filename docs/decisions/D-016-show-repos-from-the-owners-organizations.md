---
id: "D-016"
title: "Show repos from the owner's organizations too, keyed by owner/repo"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["github", "scope", "ui"]
---

# D-016 — Organization repos · Decided

Context: Noam wants the repositories he can access in his organizations (`sdlc-experts`, `fullhouse-dating`) listed next to his own. Until now every route and API path assumed the owner `noamyg`.

- **Decided:** the repo list is noamyg's own repos plus every repo he can access through organization membership (`/user/repos?affiliation=owner,organization_member`, filtered to accounts in `/user/orgs`). Repos where he is only an outside collaborator on someone else's account are left out, because he asked for organizations.
- **Owner-aware everywhere:** the API is `repos/:owner/:repo/...` and the UI routes are `/r/:owner/:repo/:id`. The API refuses any owner that is not noamyg or one of his organizations (403), so the local API can't be pointed at arbitrary GitHub accounts.
- **App access is unchanged (D-010):** an org repo is readable only once the GitHub App is installed on that organization. Until then the card says "No app access", with the install link. Installing on an org needs an org owner (Noam is an admin of both).
- **UI:** the repositories page groups repos by account: the owner first, then each organization, even an organization with no visible repos, so it is clear it was checked.
- **Rejected:** listing collaborator repos from other people's accounts (not asked for); keeping `/r/:repo` as an alias (it would collide with `/r/:owner/:repo`; the old links only lived in-session).
- **Note on IDs:** D-015 is held for the anti-slop design pass running in a parallel session.
