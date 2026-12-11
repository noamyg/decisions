# The LENS.md format — v1

> What a repository writes so Lens can show its docs. Lens never assumes how a repository keeps its
> Markdown: **LENS.md decides what is painted on the screen** ([D-033](decisions/D-033-lens-md-controls-what-lens-shows.md)).
> The API reads it with `apps/api/src/lens/` (parser, validator, evaluator, all unit-tested).

## 1. The file

`LENS.md` sits at the repository root. It is plain Markdown for people and agents, with **exactly one**
fenced block whose info string is `json lens`. That block is the declaration, and it is strict JSON
(no comments, no trailing commas), so the API reads it with `JSON.parse` and no YAML library.

Everything outside the block is for people and agents: what the repo is, and **how to keep LENS.md up
to date** (section 6). Lens ignores it.

A repository has been **onboarded** when `LENS.md` exists. Without it, Lens still shows the repo with the
always-available data (section 4) and offers **Onboard**.

## 2. What the declaration describes

**Structure, never content.** It names *kinds* of documents and how to show them. It never lists
individual files, counts or statuses: those are read from the repository each time. A new decision file
needs no LENS.md change; a new *kind* of file, a moved folder or a new field does.

```jsonc
{
  "lens": 1,                                   // format version (required)
  "project": { "name": "Lens", "summary": "One sentence for the landing card." },
  "ignore": ["**/node_modules/**"],            // globs Lens never shows
  "vocabularies": { "status": { "Decided": { "color": "mint", "hint": "In force" } } },
  "collections": [ /* many files of one kind, e.g. decisions (section 3.1) */ ],
  "documents":   [ /* single files that stand alone, e.g. CLAUDE.md (section 3.2) */ ],
  "landing":     { "widgets": [ /* what the landing card shows (section 3.3) */ ] }
}
```

Globs: `*` matches within one folder, `**` across folders, `?` one character. Paths are relative to
the repository root and use `/`.

### 2.1 Expressions

Values that Lens shows are **expressions**, never code. Lens resolves them with a dotted-path lookup and
nothing else, so a hostile LENS.md can't run anything.

- A **path** is a whole string such as `doc.status.color`.
- A **template** is a string with `{…}` parts, such as `"{doc.id} — {doc.title}"`.
- Anything else is literal text.

Roots: `doc.<field>` (a declared field), `file.<core field>` (section 4) and `project.name` /
`project.summary`. A field with a vocabulary resolves to `{ name, label, color, hint }`, so
`doc.status.name` and `doc.status.color` both work, and `{doc.status}` prints its label (the name, unless the vocabulary sets a label).

### 2.2 Colours

A colour is a **design token name**, never CSS: `blue`, `mint`, `sun`, `lilac`, `rose`, `tangerine`,
`stone`, `stone-soft` (from the shared SDLC Experts design system, D-025). Anything else is rejected, and
an unknown vocabulary value shows as `stone-soft`.

## 3. Declarations

### 3.1 Collections — many files of one kind

```jsonc
{
  "id": "decisions",                       // unique, [a-z][a-z0-9-]*
  "label": "Decisions", "item": "decision",
  "match": "docs/decisions/D-*.md",
  "frontMatter": "json-lines",             // "json-lines" (key: <JSON>), "yaml-simple" (key: value) or "none"
  "fields": {
    "id":     { "from": "frontMatter", "key": "id", "fallback": { "from": "fileName", "pattern": "^(D-\\d+)" } },
    "title":  { "from": "frontMatter", "key": "title", "fallback": { "from": "heading" } },
    "status": { "from": "frontMatter", "key": "status", "vocabulary": "status" },
    "date":   { "from": "frontMatter", "key": "date", "type": "date" },
    "tags":   { "from": "frontMatter", "key": "tags", "type": "list" },
    "supersededBy": { "from": "frontMatter", "key": "superseded_by", "type": "refs" }
  },
  "key": "id",                             // the field that names an item, and that refs point at
  "display": {
    "title": "{doc.id} — {doc.title}",
    "subtitle": "{doc.date}",
    "badges": [{ "text": "doc.status.name", "background": "doc.status.color" }],
    "sort": { "by": "doc.id", "order": "desc" },
    "filters": ["status", "tags"]
  },
  "relations": [{ "field": "supersededBy", "label": "Superseded by" }],
  "index": { "path": "docs/DECISIONS.md", "generatedBy": "npm run decisions",
             "row": "[{doc.id}]", "columns": { "Status": "status" } },
  "edit": {
    "form": [{ "field": "status", "control": "select", "lockedWhen": "doc.supersededBy" }],
    "body": "markdown"
  }
}
```

- **Fields.** `from` is `frontMatter` (with `key`), `fileName` (with a `pattern` whose first group is the
  value) or `heading` (the first `# ` heading). `type` is `string` (default), `date`, `number`, `bool`,
  `list` or `refs` (keys of items in the same collection). `fallback` is tried when the value is missing.
- **Badges.** `text` and `background` are expressions; `background` must end up a colour token. An
  optional `when` shows the badge only while that expression is non-empty and not `false`, e.g.
  `{ "text": "Against the brief", "background": "tangerine", "when": "doc.briefConflict" }`.
- **Index.** A generated file that lists the collection, such as `DECISIONS.md`. `row` finds the item's
  table row (its first cell starts with it); `columns` maps a column header to a field. When a form change
  edits such a field, Lens replaces the old value at the start of that cell with the new one, keeping
  whatever follows (a note, a flag), in the same PR. So the index never drifts, and Lens never runs
  `generatedBy` itself.
- **Edit.** `form` lists the front-matter fields "Propose changes" shows as controls (`select` takes its
  options from the field's vocabulary; `text`, `date`, `list` are also allowed; `refs`, for a field of
  type `refs`, picks other items of the same collection by their display title and stores their keys). `lockedWhen` disables a
  control while the expression is non-empty. `body: "markdown"` lets the body be edited too; `"none"`
  keeps it read-only.

### 3.2 Documents — single files

A file that a collection matches is that collection's item. Otherwise the **first** document entry
whose `match` fits it wins, so put specific entries before general ones.

```jsonc
{ "match": "CLAUDE.md", "label": "Agent rules", "role": "instructions", "edit": "text" }
{ "match": "docs/DECISIONS.md", "label": "Decision index", "role": "index", "edit": "none" }
```

`edit: "text"` opens the Markdown editor; `"none"` is read-only (generated files). `role` is a free word
shown as a badge (`instructions`, `spec`, `plan`, `guide`, `skill`, `index`, …).

### 3.3 Landing

```jsonc
"landing": { "widgets": [
  { "type": "distribution", "collection": "decisions", "by": "status", "label": "Decisions" },
  { "type": "latest", "collection": "decisions", "by": "doc.date", "show": "{doc.id} — {doc.title}", "label": "Latest" },
  { "type": "count", "collection": "decisions", "label": "Decisions" },
  { "type": "documents", "label": "Key docs", "roles": ["instructions", "spec", "plan"] }
]}
```

`distribution` is the segmented status bar with its hover breakdown. The API evaluates the widgets; the
landing page only paints the result ([D-037](decisions/D-037-landing-cards-and-project-tree-are-painted-from-lens-md.md)).

## 4. Always available (no declaration needed)

Every repository and every Markdown file has these, whatever LENS.md says, and expressions may use them:

- **Repository:** name, owner, description, visibility, default branch, last push, Markdown file count,
  whether it is onboarded, and whether LENS.md is valid.
- **File (`file.*`):** `path`, `name`, `dir`, `ext`, `size`; after the content is fetched also `title`
  (first `# ` heading, else the file name), `words` and `headings`.

Files no declaration matches still appear in the tree as **undeclared** Markdown, read-only, with an
"Update LENS.md" hint. Nothing Markdown is ever hidden unless `ignore` says so.

## 5. Validation

The API validates LENS.md on every read. An invalid file never breaks the repo page: Lens shows the
always-available view and lists the problems (JSON path and reason). Limits: one declaration block,
at most 64 KiB, 50 collections, 200 documents, 20 widgets, globs up to 200 characters. A `fileName`
`pattern` is a regular expression of at most 100 characters without nested quantifiers (no `(a+)+`),
run only on a file name, so a hostile LENS.md can't stall the API.

## 6. Keeping it up to date (the agent contract)

Onboarding writes LENS.md with this section and adds a fixed section to the repository's agent docs: every Markdown one at the root (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, …), or a new `AGENTS.md` when it has none ([D-048](decisions/D-048-agent-docs-are-model-agnostic.md))
([D-034](decisions/D-034-lens-changes-a-repository-only-by-two-kinds-of-md-only-pull-request.md)). The text of both
lives in `apps/api/src/lens/templates.ts`, so every onboarded repo gets the same words and a Lens release
can update them by PR.
