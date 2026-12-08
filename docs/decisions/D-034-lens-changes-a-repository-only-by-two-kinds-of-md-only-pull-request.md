---
id: "D-034"
title: "Lens changes a repository only by two kinds of Markdown-only pull request"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["lens-md", "github", "security"]
---

# D-034 — Two kinds of change, Markdown only · Decided

Noam: Lens "is capable of performing 2 changes in the child repo … This project can only touch MD files and only by those two scenarios."

1. **LENS.md maintenance.** On onboarding, or when a Lens release changes the format or the fixed words, Lens creates or edits `LENS.md` and adds or updates **one marked section** in `CLAUDE.md` (between `<!-- lens:claude-md:start v1 -->` and `<!-- lens:claude-md:end -->`). It touches nothing else in CLAUDE.md. The words are fixed in `apps/api/src/lens/templates.ts`: the repo "silently keeps LENS.md up to date" so its doc structure stays declared for observation and management, structure only, never content.
2. **Propose changes.** A Markdown change a person made in Lens: a form change to declared fields, or a text edit, a new file, a rename or a deletion ([D-036](D-036-propose-changes-replaces-change-status.md)).

- **Always a pull request** opened by the Lens GitHub App ([D-010](D-010-github-app-is-the-access-boundary-and-the-pr-author.md)), on a `lens/…` branch, never a direct commit. Only when a person asks for it in the UI.
- **Only `.md` files.** The API refuses any other path, and any path outside the repository, before it builds a commit. This is enforced in code and covered by tests (M5, M7).
- **Upkeep is the repo's agents' job.** Between Lens's own PRs, the repo's coding agents keep LENS.md in step, as the CLAUDE.md section tells them. Lens shows drift (files no declaration matches) and can offer a maintenance PR.
- **Development** never opens PRs on other people's repositories; tests use made-up declarations, and no repository's LENS.md is kept in this repo. Lens onboards itself through the site once it is up (Noam, 2026-12-08), like any other repository.

## Updates
- **2026-12-08 (D-048):** the marked section lives in the repository's agent docs, not only CLAUDE.md: every Markdown agent doc at the root (AGENTS.md, CLAUDE.md, GEMINI.md, …), or a new AGENTS.md when there is none. The markers become `<!-- lens:agents:start v1 -->` and `<!-- lens:agents:end -->`. Agents of every vendor keep LENS.md in step.
