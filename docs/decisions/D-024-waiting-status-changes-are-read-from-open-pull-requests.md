---
id: "D-024"
title: "Waiting status changes are read from GitHub's open pull requests; nothing is stored"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
tags: ["status-pr", "github", "ui"]
---

# D-024 — Waiting status changes come from open pull requests · Decided

Context: after a status PR was opened, the "pull request is open" notice lived only in the browser's memory, so a reload lost it. Noam asked whether it can be shown after a refresh "without handling these stuff in a db".

- **Decided:** GitHub is the record. Each repository scan also lists the repository's open pull requests and keeps the ones on a `decisions/<id>-<status>-<stamp>` branch, which is the branch name the app writes when it opens a status PR. The decision and the target status are read back from that name. The scan returns them as `pending`.
- **Shown:** the decision detail shows the notice for each waiting PR, and the decision list marks the row. A merged or closed PR is gone on the next scan, with no cleanup.
- **Only the app's own PRs:** the branch must live in the repository itself (not a fork). When the GitHub App is configured with its slug, the PR must be authored by the App.
- **Cost:** one more GitHub request per scan, cached with the scan (60 s). If it fails, the scan still succeeds, without the notices.
- **Rejected:** a database or a file of our own (a second record that can disagree with GitHub); browser storage (lost on another device, and stale after a merge).
## Updates

### Generalised to every proposed change (2026-12-08)
"Propose changes" replaces "Change status" ([D-036](D-036-propose-changes-replaces-change-status.md)). The same rule holds for every Lens PR: open PRs on a `lens/` branch, authored by the App, are read back on each scan and shown as **waiting** on the file they change. Nothing is stored.
