---
id: "D-045"
title: "Sign-in is the GitHub App's own OAuth, run by the API: no Auth0, no Cognito"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["security", "auth", "architecture"]
---

# D-045 — GitHub App OAuth, run by the API · Decided

Noam asked to check whether sign-in needs Auth0, or whether a slimmer solution fits the minimum footprint ([D-041](D-041-easy-setup-and-a-low-aws-footprint.md)). He would like it free, and ideally with login pages Lens writes itself, so they follow the design rules. The design is in [ARCHITECTURE.md](../ARCHITECTURE.md) §4.

**Auth0 isn't needed.** Lens needs more than "who is this person": it needs a **GitHub token for that person**, to read their repos as them. The Lens GitHub App ([D-010](D-010-github-app-is-the-access-boundary-and-the-pr-author.md)) already has a client ID, a client secret and a callback URL for that. Any identity service would sit in front of the same GitHub sign-in and still have to hand that token back.

- **Decided:**
  - **Flow:** the API runs GitHub's web sign-in for the App: `/api/auth/login` → GitHub → `/api/auth/callback`, with `state` and PKCE. The result is a user token that expires after 8 hours, plus a refresh token.
  - **Session:**
    - stored in the DynamoDB table ([D-042](D-042-dynamodb-is-the-database-from-the-first-hosted-version.md)), with a TTL;
    - the tokens are encrypted with AES-256-GCM, using a key kept in SSM;
    - the browser gets only a random session ID, in a `__Host-` cookie (`Secure`, `HttpOnly`, `SameSite=Lax`).
  - **Reads:** made with the user's token. GitHub limits that token to repos where the App is installed **and** the user has access, so permissions stay GitHub's.
  - **Writes:** Propose changes and Onboard need the user's own push permission on the repo, checked with their token. The PR is still opened by the App ([D-034](D-034-lens-changes-a-repository-only-by-two-kinds-of-md-only-pull-request.md)) and names the person who proposed it.
  - **Who may sign in:** an optional installer setting, `LENS_ALLOWED_USERS` (GitHub logins or orgs). Noam's installation sets it to himself.
  - **Sign-out:** deletes the session and revokes the token at GitHub.
  - **Pages:** the sign-in page, the "signed out" and "not allowed" pages, and the errors are Lens's own Angular screens, in the design system. The only screen that isn't ours is GitHub's own authorization page, which every option has.
  - **No dependency:** Node's `fetch` and `crypto` are enough (D-004).
- **Footprint and cost:** no new service and no new AWS resource. Sessions go in the table D-042 already adds; there's one more SSM parameter (the session key) and one more GitHub App callback URL. It costs $0.

| Option | Cost | Footprint | Own login pages | Verdict |
|---|---|---|---|---|
| **GitHub App OAuth in the API** | $0 | nothing new | yes, all of them | **chosen** |
| Auth0 | free up to its monthly-user limit | a second vendor, a tenant, a GitHub connection, keys | limited to its Universal Login options; fully custom pages need its custom domain and templates | rejected |
| Amazon Cognito | free tier | a user pool, plus a bridge, because GitHub isn't a standard OIDC provider | hosted pages are limited; custom pages need more code | rejected |
| GitHub OAuth App (not the App) | $0 | a second GitHub registration | yes | rejected: broad `repo` scope, and tokens don't expire |

## Updates
- 2026-12-08: **Decided.** Noam: "d45 accepted".
