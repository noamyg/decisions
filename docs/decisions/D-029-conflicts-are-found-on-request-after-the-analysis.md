---
id: "D-029"
title: "Analyze gives the summary and checks; conflicts are found on request"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["analysis", "llm", "ui"]
---

# D-029 — Conflicts on request · Decided

Context: on Claude Haiku 5.5 (D-028) an analysis still took about 5 s. Measured: the summary took 1.2–1.5 s, and the combined conflicts-and-checks request about 5 s, mostly spent writing 800–900 tokens. Noam turned down streaming the result and precomputing in the background, and asked instead: "analyze decision; only summary and checks. after clicking that, there would be another button beneath, saying 'Find conflicts'. Both on haiku low."

- **"Analyze decision"** returns what the decision does and its best-practice checks: two requests in parallel, both on Claude Haiku 5.5 at low effort with thinking off. The checks request sends only the decision itself, not the rest of the log. It asks for 4 to 6 checks, each with one short note.
- **"Find conflicts"** appears beneath the analysis once it is shown. It makes its own request (`POST …/decisions/:id/conflicts`), on the same model and settings, with the decision plus the ID, status and title of every other decision. It asks for at most 8 real conflicts.
- **The score comes from the checks only.** Conflicts no longer lower it, because they are not known when it is shown.
- **Fallbacks:** each part falls back to the built-in rules on its own (no key, a failure or an invalid answer). The rules are split the same way: `checkHeuristically` and `findConflictsHeuristically`.
- **Caching:** checks are kept until the decision itself changes. Conflicts are kept until the decision or any title, status or tag in the log changes.
- **Safety and naming:** unchanged (D-017, D-026, D-027, D-028). Both prompts fence and redact the text, replies are schema-constrained and validated, and the UI says "AI", not the model.

## Rejected
- **Streaming the result as it arrives** and **precomputing in the background:** turned down by Noam.
- **Keeping one combined request:** conflicts are the slow part and not always wanted.
