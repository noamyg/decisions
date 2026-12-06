---
id: "D-027"
title: "Claude finds conflicts and checks best practices when its key is set"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["analysis", "llm", "security"]
---

# D-027 — Claude does the conflicts and checks · Decided

Context: once Claude wrote the summary (D-026), Noam asked: "how does it actually knows there are no conflicts (best practice checks) when there was no llm up to this point?!" It didn't. Conflicts and checks came from the built-in rules (D-011), which compare words and match patterns, so "no conflicts" only meant no rule matched. Asked whether Claude should do them too, Noam said: "Yes, use Claude".

- **Decided:** when `ANTHROPIC_API_KEY` is set, conflicts and best-practice checks come from **Claude Opus 5.5 at low effort**, the same model and effort as the summary, fixed in code. The panel shows "Engine: Claude Opus 5.5".
- **What Claude reads:** the decision's own text, plus the ID, status and title of every other decision in the log. It does not read the other decisions' bodies.
- **Reply:** constrained by a JSON schema (kinds, severities and verdicts are enums), then validated as before (D-017). A conflict may only cite a decision that exists, and its title and status come from the log, not from the model.
- **Fallback:** no key, a failed or declined call, or an answer that does not validate shows the built-in rules' result, labelled "built-in rules".
- **Cost control:** an answer is kept in memory until anything it was built from changes: the decision's text, status or links, or any ID, status, title or tags in the log. Concurrent requests share one call. Only answers that validate are kept, so a bad answer is retried on the next request.
- **No opt-in flag:** `LLM_ANALYSIS` and `ANTHROPIC_MODEL` (D-026) are removed. The key turns it on.
- **OpenAI-compatible endpoint:** still used only when `OPENAI_API_KEY` is the only key set (D-011).

## Safety
The same rules as D-026: the key stays in `claude-client.ts`, and credential-shaped strings are redacted before anything is sent. That now covers the other decisions' titles too. The text is fenced as data, the model has no tools, and failures log only their kind and status.

## Rejected
- **Sending every decision's body:** a much larger request per decision. Titles find most overlaps; a contradiction hidden in another decision's body can still be missed.
- **One request for the summary and the analysis together:** the summary stays a separate small request, so it is not lost when the larger answer fails validation (D-026).

## Verified
Checked in the running API on Madlan D-066 and D-069 (2026-12-06): both came back from Claude Opus 5.5 with real findings the rules had missed, such as D-027's title still pointing to the withdrawn D-066, and services D-069 has not yet confirmed. No failures or fallbacks were logged.

## Updates

### Claude Haiku 5.5, and the model is not named in the UI (2026-12-06)
D-028: the conflicts and checks now run on Claude Haiku 5.5 at low effort with thinking off, and the panel says "Engine: AI". A fresh decision takes 4.5–10 s, and a repeat comes from the cache.

### Conflicts on request (2026-12-06)
D-029: "Analyze decision" now gives the summary and the checks only. Conflicts come from a separate request behind a "Find conflicts" button, and no longer lower the score.
