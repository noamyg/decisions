---
id: "D-003"
title: "One file per decision with metadata; DECISIONS.md is generated and validated by a zero-dependency script"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["process"]
---

# D-003 — One file per decision · Decided

One file per decision in [decisions/](.), `docs/decisions/D-NNN-slug.md`, with front matter restricted to `key: <JSON value>` lines (`id`, `title`, `status`, `status_note`, `date`, `stage`, `supersedes`, `superseded_by`, `brief_conflict`, `tags`). Updates go in the same file under a dated **Updates** section. [DECISIONS.md](../DECISIONS.md) is an index **generated** by `npm run decisions`; edit the files, not the index.

The generator, `scripts/decisions.mjs`, has no dependencies. It regenerates the index and validates the files (well-formed front matter, unique IDs, `supersedes`/`superseded_by` links resolve and agree) and exits non-zero on any problem, so CI can gate on it.

Only the main session assigns IDs; it takes the next free ID from the top of `DECISIONS.md`.
