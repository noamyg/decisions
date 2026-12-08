---
id: "D-031"
title: "The app is renamed Lens: repo sdlc-experts/lens, UI on lens.sdlc-experts.com"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["naming", "hosting", "dns"]
---

# D-031 — The app is renamed Lens · Decided

Context: Noam asked to "rename this project all across from 'decisions' to 'lens'. folder, repo, icons, logos." The app is about to grow into several modules for controlling Claude's context and docs, so a name tied to decision logs no longer fits. Noam chose the display name **Lens** and the domain **lens.sdlc-experts.com**.

- **Name:** the wordmark, page title, route titles, aria labels and the text of status-change PRs say **Lens**. The logo mark and favicon stay the shared SDLC Experts ones from the design system (D-025); there is no Lens-specific mark.
- **Repo:** `sdlc-experts/decisions` → `sdlc-experts/lens`. GitHub redirects the old URLs and git remotes; local clones should point `origin` at `https://github.com/sdlc-experts/lens.git`.
- **Folder:** the local checkout moves from `D:\JavaScript\decisions` to `D:\JavaScript\lens`.
- **Domain:** `lens.sdlc-experts.com` replaces `decisions.sdlc-experts.com`. DNS in GoDaddy: `CNAME lens → sdlc-experts.github.io` (Noam). The Pages custom domain is switched once this change is on `main`, because the deployed UI checks its own host name.
- **Allowed origins (D-018):** `http://localhost:4200` and `https://lens.sdlc-experts.com`. The old domain is **not** kept: once GitHub Pages no longer claims it, a `decisions` CNAME still pointing at `sdlc-experts.github.io` could be claimed by another Pages site. So the old CNAME is deleted in GoDaddy (or the domain is verified in the org, D-020 follow-up).
- **GitHub App:** renamed `decisions-lens-noamyg` → `lens-noamyg`. Its id, key and installations don't change; the slug (`GITHUB_APP_SLUG`) and the bot login do.
- **Not renamed:** the decision-log feature keeps its name: `docs/decisions/`, `npm run decisions`, the `decisions` module in the API, and the past decision records, which describe what was true then.

## Rejected
- **"SDLC Lens":** longer, and the SDLC Experts mark next to it already says whose it is.
- **Keeping the old domain as an extra allowed origin:** see the takeover risk above.

## Updates
