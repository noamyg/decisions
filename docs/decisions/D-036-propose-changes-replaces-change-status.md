---
id: "D-036"
title: "'Propose changes' replaces 'Change status': a declared form, or a Markdown editor (CodeMirror 6)"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["ui", "editing", "lens-md"]
---

# D-036 — Propose changes · Decided

Noam: "Change status will become 'Propose changes'". It shows the form we have for decisions when the collection's declaration has one, and opens text files such as CLAUDE.md in an editor "BUILT FOR EDITING md files", supporting all change types.

- **Form:** when a collection declares `edit.form`, Propose changes shows those controls (a select fed by the field's vocabulary, text, date, list), with `lockedWhen` disabling a control. Only the edited front-matter lines change, byte for byte otherwise; a declared `index` row is updated in the same PR. If `edit.body` is `markdown`, the body is editable below the form.
- **Text:** a document with `edit: "text"` opens in the Markdown editor, with a live preview and a diff before the PR. Documents with `edit: "none"` (generated files) have no Propose changes.
- **Change types:** edit, create (a new file in a collection's folder or a new document), rename or move, and delete. Every one is a PR (D-034) with a preview of the exact diff.
- **Editor: CodeMirror 6** (`@codemirror/view`, `@codemirror/state`, `@codemirror/lang-markdown`; MIT). It edits the Markdown source itself, so the PR diff shows only what the person changed. It has Markdown syntax highlighting, a toolbar Lens adds (bold, heading, list, link), and the preview uses the renderer Lens already has (`marked`).

## Rejected
- **PrimeNG Editor:** it is Quill, a rich-text (HTML) editor, not Markdown, and PrimeNG brings its own theme next to the shared design system (D-025).
- **WYSIWYG Markdown editors (Milkdown, Toast UI):** they re-serialise the whole file on save, so a one-word edit can reformat a file agents maintain and bury the change in a noisy diff. Toast UI is also barely maintained.
- **A plain textarea:** no highlighting, no Markdown shortcuts; not "built for editing md".
