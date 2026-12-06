---
id: "D-023"
title: "The app does not read or show stage or brief conflict"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["ui", "parser"]
---

# D-023 — No stage, no brief conflict in the app · Decided

Context: the app showed a "Brief conflict" flag and a "Stage N" label. Both came from the front matter of the logs it was first built against. Noam: "completely remove stage n and brief conflict. keep the rest".

- **Decided:** the app ignores the `stage` and `brief_conflict` front-matter fields. The parser does not read them, the API does not return them, and the UI has no flag, label or overview entry for them.
- **Kept:** everything else: statuses, status notes, dates, tags, supersede links, analysis and status PRs.
- **Unchanged:** the decision files themselves. Logs that carry these fields are still read as they are (brief #1), and this repo's own log keeps its format and its `npm run decisions` index, including the ⚠ mark.
- **Consequences:** a decision that pulls against its repo's brief no longer appears under "Worth a look" on the repository overview.
