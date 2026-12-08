---
id: "D-046"
title: "Verify a real proposal PR on this repo with a temporary LENS.md, removed before M7"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["testing", "milestones"]
---

# D-046 — Verifying a real proposal PR · Decided

M5's "Done when" asks for a proposal PR verified on this repo only. A proposal is allowed only where LENS.md says a file may be edited, and this repo has no LENS.md: Noam wants Lens to onboard itself through the site ([D-034](D-034-lens-changes-a-repository-only-by-two-kinds-of-md-only-pull-request.md)). Until then every file here is read-only, and Lens correctly refuses every proposal (checked live on 2026-12-08).

Options considered:
1. **Wait for M7.** Lens onboards itself, the onboarding PR is merged, then M5's PR check runs on this repo. M5 stays open until then.
2. **A sandbox repository** owned by Noam, for example `sdlc-experts/lens-sandbox`, with a small LENS.md and the App installed.
3. **A temporary LENS.md on this repo,** removed after the check.

Claude recommended option 2.

## Decision (2026-12-08)

Noam chose **option 3**: verify on this repository. This is a deliberate, time-boxed exception to "no repository's LENS.md is kept here" (CLAUDE.md, D-034):

- A **temporary** `LENS.md` is added at the root, written by hand for the check. Its prose says it is temporary. It is not the self-onboarding.
- The local API opens real proposal PRs through the GitHub App on `lens/*` branches. They are checked (author, branch, files, the index cell) and **closed unmerged**, and their branches deleted.
- The temporary `LENS.md` is **removed before M7 starts**, so Lens still onboards itself through the site.

## Updates

- **2026-12-08:** Done. The temporary LENS.md landed with PR #30. The local API opened #31 (a status change in a form, with the DECISIONS.md cell and a CLAUDE.md edit) and #32 (create, rename and delete). Both were authored by the App on `lens/` branches with one commit each, then closed unmerged with their branches deleted. The temporary LENS.md stays until M7 starts.
- **2026-12-08:** the temporary LENS.md is removed on the M7 branch, before onboarding is built on it, so Lens onboards itself through the site.
