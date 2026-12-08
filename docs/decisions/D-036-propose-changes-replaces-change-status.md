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

## Updates
- **2026-12-08 (M6, as built):**
  - **Review before the PR:** the review step shows the exact commit. A new `POST …/proposals/preview` plans it with every check of a real proposal and returns each file before and after, without writing. So the diff includes what the person did not type themselves, such as the index cell a form change updates.
  - **One change per file:** a `fields` change may carry the new body too, so a form change and a text edit to one item go into one change. The front matter still changes only through the form, so locks and vocabularies hold.
  - **Editor:** the editor edits the body only; an item's front matter stays out of it. CodeMirror loads on first use, in its own chunk. `@codemirror/commands` is added for undo, redo and the standard keys.
  - **Unsent edits:** they stay in memory for the session and come back when the sheet reopens on an unchanged file, with **Discard changes**. They are never written to browser storage, because the text may come from a private repository.
  - **Delete:** the pull request button names the file ("Open pull request to delete CLAUDE.md").
