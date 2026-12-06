---
id: "D-011"
title: "Analysis is provider-agnostic: built-in rules always, an LLM optionally"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["analysis", "llm"]
---

# D-011 — Provider-agnostic analysis · Decided

Context: Noam asked for an "agnostic analysis" of a decision: conflicts with other decisions, and a check against modern software development best practices. No LLM key is configured, and nothing may incur charges without Noam's say.

- **Decided:** built-in rules always run.
  - Conflicts: mutual supersede links, stale references to superseded decisions, an "overlap" from title, tag and body similarity, and a "possible contradiction" when one active decision rules out (no/never/instead of…) a distinctive term the other adopts. Terms common across the log's titles are ignored.
  - Practice checks: context, a decision-shaped title, rejected alternatives, consequences, date, pending age, status vs links, references that resolve, length, engineering anti-patterns (secrets, no tests, direct pushes to main, weak hashing, manual deploys, no observability, disabled security controls), and reversibility.
- **Optional:** if `ANTHROPIC_API_KEY` (or `OPENAI_API_KEY` + `OPENAI_BASE_URL`) is set, the same request goes to that model, and its JSON result replaces the rules' result. If the model fails, the rules' result stands.
- **Consequences:** the rules flag *possible* conflicts, so the UI wording says "possible". Precision was tuned against Madlan and Ricky. For example, Ricky's D-019 vs D-028 is flagged, and D-028 does amend D-019.

## Updates

### The analysis opens with a summary of the decision (2026-12-06)
Noam asked the analysis to start with one or two sentences on what the decision does. The built-in summary is taken from the decision's own text (`apps/api/src/analysis/gist.ts`), in this order:
1. the first content under a "Decision" heading;
2. a decision-like label (**Decided:**, **The gate:**, **Now:**…);
3. the first paragraph or bullet that isn't the requester's quote, context, findings, a rejected option or a meta line;
4. the title.

It was tuned against every Madlan (136) and Ricky (52) decision, and only one falls back to its title. With an LLM configured, the model writes `gist` instead, cleaned and length-bounded like its other fields (D-017).

### The summary never repeats the title (2026-12-06)
Noam saw "What this decision does" show the title again (Madlan D-019, where every line is a labelled context bullet). Step 4 above is replaced:
4. the latest **Update:** line, which holds the outcome when every other line is context;
5. nothing. An empty summary is not shown.

A summary that only restates the title is dropped, whether it comes from the rules or from an LLM.

### The summary skips where a decision came from (2026-12-06)
Noam saw "What this decision does" show "Source: a side session with Noam…, relayed to this session. Pending Noam's confirmation here." (Madlan D-066). The built-in summary does not write anything: it picks a sentence from the decision's text by rules, and that note was the first line the rules accepted. The rules now also skip:
- a line about where the decision came from (a "Source:" line, "side session", "main session", "relayed"), including a leading italic note in front of other text;
- a line that is only a link.

A line that opens with "Replaces the…" and goes on to say what changed is no longer treated as a pointer to another decision. Checked against every Madlan and Ricky decision: four summaries changed (Madlan D-066, D-097, D-099, D-113), all of which were such notes. Only an LLM writes a real summary; none is configured.

### The summary is Claude's, and the full LLM analysis is opt-in (2026-12-06)
D-026: Claude Opus 5.5 writes the summary in its own small request. The full LLM analysis described above no longer starts just because a key is set; it needs `LLM_ANALYSIS=on`. The built-in rules still run always and remain the fallback.

### Claude does the conflicts and checks (2026-12-06)
D-027: with `ANTHROPIC_API_KEY` set, conflicts and best-practice checks come from Claude Opus 5.5 at low effort. `LLM_ANALYSIS` and `ANTHROPIC_MODEL` are removed. An OpenAI-compatible endpoint is used only when it is the only key set. The rules stay the fallback.

### Claude Haiku 5.5 (2026-12-06)
D-028: the summary, conflicts and checks run on Claude Haiku 5.5 with thinking off. The UI says "AI", not the model's name.

### Conflicts on request (2026-12-06)
D-029: "Analyze decision" now gives the summary and the checks only. Conflicts come from a separate request behind a "Find conflicts" button, and no longer lower the score.
