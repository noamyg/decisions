---
id: "D-033"
title: "Lens never assumes a document structure; each repository's LENS.md controls what Lens shows"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["lens-md", "product"]
---

# D-033 — LENS.md controls what Lens shows · Decided

Noam: "this project will NEVER assume the structure of the md file. The LENS.md file will always control what's painted on the screen. Lens is from now on an observation platform for managing AI-managed code projects that helps developers and non-developers be in control of the documentation of these projects."

- **Decided:** Lens has no built-in knowledge of any doc layout: not decision logs, not `D-NNN` names, not statuses, not front-matter keys. A repository says how it keeps its docs in a root `LENS.md` (format: [LENS_FORMAT.md](../LENS_FORMAT.md)): collections, single documents, fields, vocabularies, badges, forms and the landing card. The API evaluates that declaration; the UI paints the result.
- **What is always shown, declared or not:** the repository's own facts, and every Markdown file as a plain, read-only document in the tree ([LENS_FORMAT §4](../LENS_FORMAT.md)). Nothing Markdown is hidden unless LENS.md ignores it.
- **What stays Lens's own, not LENS.md's:** Analyze, Open on GitHub, Propose changes, the tree's navigation and breadcrumbs. They work on whatever the declaration describes.
- **Consequences:** the decision-specific parser (`apps/api/src/decisions/`) becomes one collection declaration in each repository's LENS.md. It is removed once the LENS.md path serves the same screens (M5).
