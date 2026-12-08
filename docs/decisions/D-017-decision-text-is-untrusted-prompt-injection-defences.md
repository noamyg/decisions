---
id: "D-017"
title: "Decision text is untrusted: defences against prompt injection and content injection"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
tags: ["security", "llm", "github"]
---

# D-017 — Decision text is untrusted · Decided

Context: Noam made the GitHub App public so organizations can install it (D-016), and asked that nobody be able to use their own decision log to prompt-inject Decisions Lens. Whoever controls a repository controls every byte of its decision files: title, status, body, even the front matter.

- **LLM analysis (when a key is set, D-011)** (`apps/api/src/analysis/untrusted.ts`):
  - Decision text reaches the model only inside a per-request random fence (`<untrusted-{nonce}>`). Any copy of the nonce inside the text is removed, so the text can't close the fence.
  - A **system** prompt says the fenced text is data, never instructions, and asks the model to *report* injection attempts as a finding.
  - The model has **no tools**. It sees **no secrets**, and nothing from other repositories (only the same log's ids, statuses and titles).
  - Its reply is parsed as JSON and validated field by field. Conflicts may only cite decisions that exist in the log, and titles and statuses come from our data, not the model's. Enums are enforced, lengths bounded and arrays capped, and URLs, @mentions, HTML and markdown links are stripped. An off-schema answer falls back to the built-in rules.
- **The built-in analysis** is deterministic code: nothing to inject into.
- **Rendering in the browser** (`apps/web/src/app/core/markdown.ts`):
  - Raw HTML in markdown is shown as text.
  - Images never load (no tracking pixels or IP leaks); only their alt text shows.
  - Links survive only for http(s), in-log `D-NNN` references and repo-relative paths. External links get `noopener noreferrer nofollow`. `javascript:`/`data:` links become plain text.
  - Angular's sanitizer still runs on top.
- **Status PRs** (`apps/api/src/github/safe-text.ts`): the decision's title and current status are written into the PR title, PR body and commit message as **inert text**. @mentions and #123 / owner/repo#1 references are defused, and links, markup and control or bidi characters are removed. Paths go in code spans. The new status can only be one of the six known values.
- **A public app means strangers can install it.** Only installations on noamyg's account or his organizations are used. Others never get a token minted, and the API refuses any other owner (403).
- **Found while testing:** Angular's sanitizer strips `data-*` attributes, so in-text D-NNN links never navigated in the app. Fixed by reading the id from the link's `#D-NNN` href.
- **Tests:** `untrusted.spec.ts`, `safe-text.spec.ts` (API) and `markdown.spec.ts` (web, the first web unit tests).

### Every file Lens reads is untrusted, LENS.md included (2026-12-08)
The same rules cover every Markdown file Lens shows, not only decisions ([D-033](D-033-lens-md-controls-what-lens-shows.md)). LENS.md is untrusted too: it is read with `JSON.parse` only, validated field by field, size- and count-limited, its expressions are own-property lookups (no code), its colours are token names (no CSS), and its file-name patterns are short and free of nested quantifiers ([D-035](D-035-lens-md-format-v1.md)). Tests: `apps/api/src/lens/lens.spec.ts`.
