---
id: "D-028"
title: "The AI analysis runs on Claude Haiku 5.5, and the UI does not name the model"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["analysis", "llm", "cost"]
---

# D-028 — Claude Haiku 5.5, unnamed in the UI · Decided

Context: with the summary (D-026) and the conflicts and checks (D-027) on Claude Opus 5.5, Noam said: "way too slow and expensive. switch to haiku. don't tell what model it is on the frontend."

- **Decided:** both requests use **Claude Haiku 5.5** (`claude-haiku-5-5`) at low effort with **thinking off**. Everything else in D-026 and D-027 stays: the same prompts, JSON-schema replies, validation, redaction, caching and fallback to the built-in rules.
- **The model is not shown or sent to the browser.** The API reports AI output only as `ai` (`engine` and `gistBy`), and the panel says "Written by AI" and "Engine: AI". A test fails if an analysis result names a model or provider. Server logs still say "Claude" when a call fails, which stays on the owner's machine.
- **Caching follows the model:** a cached answer is keyed by the model, so answers from Opus 5.5 are not reused.

## Measured (2026-12-06, running API, Madlan)
- Fresh decisions: D-066 in 9.7 s, D-069 in 4.5 s, D-099 in 5.7 s. On Opus 5.5 at low effort they took about 10 s each.
- The same decision again: under 10 ms, from the cache.
- List prices per million tokens: Haiku 5.5 $0.10 input / $0.50 output, against $4 / $20 for Opus 5.5, about 40 times less.
- All three came back with a summary, conflicts and checks. No failures or fallbacks were logged.

## Rejected
- **Keeping thinking on:** slower and more output tokens, for a short summary and a checklist.
- **Merging the summary and the analysis into one request:** kept separate, so the summary is not lost when the larger answer fails validation (D-026).
