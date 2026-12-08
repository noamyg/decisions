---
id: "D-047"
title: "Analyze works on any document and reads only its text and LENS.md"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["analysis", "lens-md"]
---

# D-047 — Analyze on any document · Decided

M6 asks that "Analyze works on any document". The old Analyze was built for decision logs:
- **Checks:** context, rejected alternatives, `D-NNN` references, "Superseded" status.
- **Summary:** picked by rules that knew one repository's headings and labels ("## Decision", "**Noam:**").

That breaks "Lens never assumes the structure of a Markdown file" (D-033), so M6 rebuilt it.

## What Analyze does now
- **Summary (AI):** "What this says" instead of "What this decision does", for any document.
- **Summary (rules fallback):** the first paragraph or bullet that says something. It knows no headings, labels or ID formats.
- **Built-in checks (any document):** reads only the text:
  - has a title;
  - structured with headings when long;
  - a readable length;
  - links to Markdown files and headings resolve;
  - no TODO or placeholder left;
  - nothing shaped like a credential;
  - the existing modern-practice checks (secrets in git, tests, trunk safety, password hashing, deploys, observability, security controls).
- **Built-in checks (items only):** read only what LENS.md declares:
  - declared `refs` resolve within the collection;
  - every declared field has a value;
  - values are in their vocabulary.
- **AI checks:** the model is told the document's kind from LENS.md (a collection's label, or a document's label or role), so it judges a decision as a decision and agent rules as agent rules. That kind and the declared fields go inside the untrusted fence (D-017), since they come from the repository too.
- **Find conflicts:** only for items, against the other items of the same collection.
  - **Built-in rules:** shared ground, and one side ruling out what the other adopts.
  - **Items linked by a declared ref** are related on purpose, so they are skipped.
  - **AI:** the model may cite only the numbers Lens lists. The path, title and badges come from Lens's own data.
- **Removed:** the decision-only conflict kinds ("broken supersede link", "stale reference"), and the status names the old rules treated as active.

## Why
D-033 and D-034. One Analyze serves every repository. What makes a doc good is judged from the doc itself and from its declaration, never from a layout Lens assumes.

## Updates
- **2026-12-08:** Noam accepted it.
