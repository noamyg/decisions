---
id: "D-040"
title: "The LENS.md platform milestones start before M1–M3 are done"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["process", "plan"]
---

# D-040 — Platform milestones start now · Decided

Context: M1 is in review (Pages → local API not yet confirmed in Chrome), and M2 (GitHub sign-in) and M3 (CI gate) haven't started. D-007 says no milestone starts before the current one is done unless Noam approves it as a decision. Asked, Noam chose: "Approve: start it now".

- **Decided:** M4–M8 (LENS.md format and evaluator, API, UI, onboarding, AWS) are added to [PLAN.md](../PLAN.md), and M4 starts now. M1–M3 stay open and keep their "Done when"; M8 (AWS) needs M2 done first.

## Updates
- 2026-12-08: **Removing the old decision endpoints moves from M5 to M6.** The current UI and Analyze still call them, so removing them in M5 would break the app until M6. They go in M6, together with the screens that use them, and Analyze becomes document-based there.
