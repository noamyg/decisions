---
id: "D-013"
title: "Custom domain decisions.noamyg.com is deferred to Phase 2"
status: "Superseded"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: ["D-020"]
brief_conflict: false
tags: ["hosting", "scope"]
---

# D-013 — Domain deferred · Proposed

Context: Noam: "what I wrote earlier about the domain keep for next milestone".

- **Proposed:** the UI is served on `https://noamyg.github.io/decisions/` for now. M2 adds a `CNAME` for `decisions.noamyg.com`, together with GitHub sign-in (see D-009).
- **Open question for M2:** whether the API moves off localhost at the same time. The domain is only useful to others once it does.

## Updates

### Interim URL changed (2026-12-06)
Until the custom domain lands, the UI is served at `https://sdlc-experts.github.io/decisions/` (the repo moved to the sdlc-experts organization, [D-019](D-019-repository-moves-to-the-sdlc-experts-organization.md)).

### Superseded by D-020 (2026-12-06)
Noam brought the domain forward: the UI is served on `decisions.sdlc-experts.com` (the repo now belongs to sdlc-experts). See [D-020](D-020-ui-served-on-decisions-sdlc-experts-com.md).
