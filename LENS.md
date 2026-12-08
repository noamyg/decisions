# LENS.md — temporary

This file is **temporary** ([D-046](docs/decisions/D-046-where-to-verify-a-real-proposal-pr-before-lens-onboards-itself.md)).
It was written by hand only to verify real proposal PRs for milestone M5, and it is removed before M7,
when Lens onboards this repository through the site. Do not maintain it.

```json lens
{
  "lens": 1,
  "project": { "name": "Lens", "summary": "An observation platform for the docs of AI-managed projects." },
  "vocabularies": {
    "status": {
      "Decided": { "color": "mint", "hint": "In force" },
      "Proposed": { "color": "sun", "hint": "Claude recommends, Noam decides" },
      "Open": { "color": "blue", "hint": "Not decided yet" },
      "Superseded": { "color": "stone", "hint": "Replaced by a later decision" },
      "Withdrawn": { "color": "stone-soft" },
      "Closed": { "color": "stone-soft" }
    }
  },
  "collections": [
    {
      "id": "decisions",
      "label": "Decisions",
      "item": "decision",
      "match": "docs/decisions/D-*.md",
      "frontMatter": "json-lines",
      "fields": {
        "id": { "from": "frontMatter", "key": "id", "fallback": { "from": "fileName", "pattern": "^(D-\\d+)" } },
        "title": { "from": "frontMatter", "key": "title", "fallback": { "from": "heading" } },
        "status": { "from": "frontMatter", "key": "status", "vocabulary": "status" },
        "date": { "from": "frontMatter", "key": "date", "type": "date" },
        "tags": { "from": "frontMatter", "key": "tags", "type": "list" },
        "supersededBy": { "from": "frontMatter", "key": "superseded_by", "type": "refs" }
      },
      "key": "id",
      "display": {
        "title": "{doc.id} — {doc.title}",
        "subtitle": "{doc.date}",
        "badges": [{ "text": "doc.status.name", "background": "doc.status.color" }],
        "sort": { "by": "doc.id", "order": "desc" },
        "filters": ["status", "tags"]
      },
      "relations": [{ "field": "supersededBy", "label": "Superseded by" }],
      "index": {
        "path": "docs/DECISIONS.md",
        "generatedBy": "npm run decisions",
        "row": "[{doc.id}]",
        "columns": { "Status": "status" }
      },
      "edit": {
        "form": [{ "field": "status", "control": "select", "lockedWhen": "doc.supersededBy" }],
        "body": "markdown"
      }
    }
  ],
  "documents": [
    { "match": "docs/DECISIONS.md", "label": "Decision index", "role": "index", "edit": "none" },
    { "match": "CLAUDE.md", "label": "Agent rules", "role": "instructions", "edit": "text" },
    { "match": "docs/SPEC.md", "label": "Spec", "role": "spec", "edit": "text" },
    { "match": "docs/PLAN.md", "label": "Plan", "role": "plan", "edit": "text" },
    { "match": "docs/*.md", "label": "Doc", "role": "guide", "edit": "text" }
  ],
  "landing": {
    "widgets": [
      { "type": "distribution", "collection": "decisions", "by": "status", "label": "Decisions" },
      { "type": "latest", "collection": "decisions", "by": "doc.date", "show": "{doc.id} — {doc.title}", "label": "Latest" },
      { "type": "documents", "label": "Key docs", "roles": ["instructions", "spec", "plan"] }
    ]
  }
}
```
