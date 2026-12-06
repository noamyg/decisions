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
