---
id: "D-012"
title: "Never change Madlan or Ricky; status PRs are tested on this repo"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["process", "testing"]
---

# D-012 — Madlan and Ricky stay untouched · Decided

Context: Noam said "no changes to madlan or Ricky whatsoever". The App is installed on all of noamyg's repositories, so it *could* open PRs there.

- **Decided:** development and verification only read Madlan and Ricky. The end-to-end status-change test runs on this repository's own decision log (`noamyg/decisions`). Opening a PR elsewhere happens only when Noam clicks "Open pull request" in the UI.
- **Consequences:** this repo's own `docs/decisions` doubles as the fixture for the write path.
