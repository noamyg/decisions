---
id: "D-035"
title: "LENS.md format v1: Markdown with one strict-JSON 'json lens' block, expressions as lookups, colours as tokens"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["lens-md", "format", "security"]
---

# D-035 — The LENS.md format · Decided

Noam asked for "a declarative structure … written in a way that can be interpreted by an API", that declares structure and desired UI (e.g. `badges: [{text: "doc.status.name", background: "doc.status.color"}]`), never the files themselves. The format is [LENS_FORMAT.md](../LENS_FORMAT.md).

- **One file, two readers.** LENS.md is Markdown, so people and agents read the instructions in it; the declaration is a single fenced ` ```json lens ` block, so the API reads it with `JSON.parse`.
- **Expressions are dotted-path lookups** (`doc.status.color`) or templates (`"{doc.id} — {doc.title}"`) over `doc`, `file` and `project`, resolved on own properties only. No eval and no functions, so a hostile LENS.md can't run code (D-017).
- **Colours are design-token names** (`mint`, `sun`, …), never CSS, so LENS.md can't break the design system (D-025) or inject styles.
- **Limits** against a hostile file: 64 KiB, capped counts, globs relative to the root, `fileName` patterns short and without nested quantifiers.
- **Always-available data:** repository facts and core file fields (`file.path`, `file.title`, …) work with any declaration or none.
- **Validated on every read;** an invalid LENS.md shows the always-available view and the list of problems, never an error page.

## Rejected
- **YAML:** needs a parser dependency (D-004) and is easy for agents to break silently.
- **A separate `lens.json`:** the instructions for agents and the declaration belong together, in a file people open.
- **A JSONPath or JS expression language:** more power than painting needs, and a security surface.
