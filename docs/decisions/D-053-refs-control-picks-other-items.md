---
id: "D-053"
title: "A refs control lets people pick other items of the same collection in Propose changes"
status: "Decided"
status_note: null
date: "2026-12-11"
stage: null
supersedes: []
superseded_by: []
tags: ["lens-md", "propose-changes", "ui"]
---

# D-053 — A refs control lets people pick other items of the same collection

Context: Noam found that "Superseded by" could not be set in Propose changes: the form only knew `select`, `text`, `date` and `list`, and Lens's own LENS.md did not put the field in the form at all.

- **Decided:** LENS.md gets a new form control, `refs`, for a field of type `refs`. It offers the other items of the same collection, shown by their declared display title, and stores their keys.
- **In the sheet:** picked items show as removable chips; a text box with a suggestion list finds more by title or key.
- **Checked on the server:** every key must name an existing item of the collection, not the item itself, and appear once. Anything else is refused before a pull request is planned.
- **Lens's own LENS.md** puts `supersedes` and `supersededBy` in the decisions form as `refs` controls.
- **Not decided here:** setting one side of a relation does not change the other item (its `supersedes`, or its status). That stays a separate change.
