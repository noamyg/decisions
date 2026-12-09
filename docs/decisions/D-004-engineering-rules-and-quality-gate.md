---
id: "D-004"
title: "Engineering rules and the quality gate"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
tags: ["process", "ci"]
---

# D-004 — Engineering rules and quality gate · Decided

- Keep it simple: no new dependency, service or abstraction without a clear reason.
- Every boundary to an outside vendor or platform is an interface; a new vendor is a new implementation, not a change to the core.
- Test business logic and add a regression test for every bug fix.
- The project keeps working `typecheck`, `lint`, `test` (non-watch), `build` and `decisions` commands, in whatever form the stack uses. Run them before calling a task done, and show the output.
- CI runs the same gate on every push and PR, plus a dependency audit (high/critical) and secret scanning.

**Honest status.** Commands or CI not yet in place are listed here as pending (PLAN M1) and are never claimed. Where the stack has no meaningful equivalent (e.g. no type checker), say so here rather than adding a no-op command.

In place now: `typecheck` (API + web), `test` (API with vitest, plus web unit tests from D-017), `build` (API + web) and `decisions`, all from the repo root. Pending: `lint` (oxlint is wired as `npm run lint`, but a Windows Application Control policy on the owner machine blocks its native binary, so it has not run green yet; it runs in CI under M3), web lint, and CI running the gate on every PR (milestone M3).

## Updates
- 2026-12-08: **`lint` runs green.** The Windows block on oxlint's native binary no longer applies: `npm run lint` (type-aware) exits 0 with no warnings after six small fixes. Still pending: web lint, and CI running the gate on every PR (M3).
- 2026-12-09: **Web lint and CI are in place (M3).** `npm run lint` now runs oxlint, type-aware, on the API and the web app, and fails on any warning (`--deny-warnings`). The web app uses the same tool as the API, so there is no new kind of dependency. [ci.yml](../../.github/workflows/ci.yml) runs `typecheck`, `lint`, `test`, `build` and `decisions` (and fails if the decision index is stale) on every push and pull request. It also scans the whole git history for secrets with the gitleaks command-line image, pinned to a version; gitleaks-action is not used because organizations need a paid licence for it. Nothing is pending any more.
