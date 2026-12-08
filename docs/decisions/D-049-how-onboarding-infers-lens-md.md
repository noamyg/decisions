---
id: "D-049"
title: "Onboarding infers LENS.md from the repository's own files; a person reviews it in the PR"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["onboarding", "lens-md"]
---

# D-049 — How onboarding drafts LENS.md · Decided

M7 asks Onboard to infer collections, fields, vocabularies and documents. Lens may not know any layout (D-033), so the draft comes only from what the files show. The rules are in `apps/api/src/lens/infer.ts` and tested on made-up trees.

## Collections (three files or more of one kind)
- **What counts as a kind:**
  - files in one folder whose names share a numbered prefix: `R-001-…`, `R-002-…` becomes `folder/R-*.md`;
  - the same file name in sibling folders: `skills/a/GUIDE.md`, `skills/b/GUIDE.md` becomes `skills/*/GUIDE.md`.
- **Fields:** front-matter keys at least 60% of the files share. Their type comes from the values:
  - dates;
  - numbers and true/false values;
  - lists;
  - references: lists whose values are mostly other items' keys;
  - vocabularies: a few short values that repeat. One value counts once at least ten files share it.
  - Front matter is json-lines when every value is JSON, yaml-simple otherwise.
- **Key and title:**
  - **Key:** a unique, short value every item has, else the numbered part of the file name.
  - **Title:** a shared `title` key, falling back to the first heading.
- **Display, form and colours:**
  - The badge and the landing distribution use the vocabulary.
  - The subtitle and sort use the date.
  - Filters use vocabularies and lists that have values.
  - The form gets selects for vocabularies, plus dates and lists.
  - Colours go by frequency: the most common value gets the first colour. The person gives them meaning in the PR.
- **Index:** a Markdown table elsewhere whose rows start with most items' keys. Its columns are matched to fields by their values. It is declared read-only.

## Documents
- **Every other file is declared**, so nothing shows as undeclared:
  - agent docs become `instructions`;
  - a folder of four or more loose files becomes one entry;
  - any other file gets its first heading as label and its name as role.

## The pull request
- **What it holds:** LENS.md (an introduction, the declaration, Lens's maintenance words), and the agent-docs section from D-048.
- **Checked before it opens:** the draft must pass the LENS.md validator, or onboarding fails before any write.
- **Shown first:** what was found and the exact diffs. The PR opens only on the person's click.

## Lens releases
- When Lens's words in an onboarded repository are older than the running Lens, the repo page offers **Review the update**.
- That PR changes only Lens's words: the maintenance section of LENS.md and the marked agent-docs section. Nothing else in either file changes.

## Checked live (2026-12-08, previews only, nothing written)
- **ricky and madlan:** the decision log was found with its fields and its `DECISIONS.md` index.
- **madlan's draft:** also a status vocabulary, supersede references and a form.
- **Agent docs:** each repo's root `CLAUDE.md` gets the section, and no AGENTS.md is added where an agent doc exists.
