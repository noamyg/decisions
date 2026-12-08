# LENS.md

This file tells [Lens](https://github.com/sdlc-experts/lens/blob/main/docs/LENS_FORMAT.md) how this repository keeps its documentation: which kinds of Markdown files exist, where they live, which fields they carry and how to show them. Lens drafted it from the files it found when the repository was onboarded. Change anything that is not right.

```json lens
{
  "lens": 1,
  "project": {
    "name": "lens",
    "summary": "Lens — an observation platform for the docs of AI-managed projects, shaped by each repository's LENS.md"
  },
  "ignore": [
    "**/node_modules/**"
  ],
  "vocabularies": {
    "status": {
      "Decided": {
        "color": "mint"
      },
      "Superseded": {
        "color": "blue"
      }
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
        "id": {
          "from": "frontMatter",
          "key": "id",
          "fallback": {
            "from": "fileName",
            "pattern": "^(D-\\d+)"
          }
        },
        "title": {
          "from": "frontMatter",
          "key": "title",
          "fallback": {
            "from": "heading"
          }
        },
        "status": {
          "from": "frontMatter",
          "key": "status",
          "vocabulary": "status"
        },
        "statusNote": {
          "from": "frontMatter",
          "key": "status_note"
        },
        "date": {
          "from": "frontMatter",
          "key": "date",
          "type": "date"
        },
        "supersedes": {
          "from": "frontMatter",
          "key": "supersedes",
          "type": "refs"
        },
        "supersededBy": {
          "from": "frontMatter",
          "key": "superseded_by",
          "type": "refs"
        },
        "tags": {
          "from": "frontMatter",
          "key": "tags",
          "type": "list"
        }
      },
      "key": "id",
      "display": {
        "title": "{doc.id} — {doc.title}",
        "sort": {
          "by": "doc.date",
          "order": "desc"
        },
        "subtitle": "{doc.date}",
        "badges": [
          {
            "text": "doc.status.name",
            "background": "doc.status.color"
          }
        ],
        "filters": [
          "status",
          "tags"
        ]
      },
      "relations": [
        {
          "field": "supersedes",
          "label": "Supersedes"
        },
        {
          "field": "supersededBy",
          "label": "Superseded by"
        }
      ],
      "edit": {
        "form": [
          {
            "field": "status",
            "control": "select"
          },
          {
            "field": "date",
            "control": "date"
          },
          {
            "field": "tags",
            "control": "list"
          }
        ],
        "body": "markdown"
      },
      "index": {
        "path": "docs/DECISIONS.md",
        "row": "[{doc.id}]",
        "columns": {
          "Decision": "title",
          "Status": "status"
        }
      }
    }
  ],
  "documents": [
    {
      "match": "docs/DECISIONS.md",
      "label": "Decisions index",
      "role": "index",
      "edit": "none"
    },
    {
      "match": "CLAUDE.md",
      "label": "Project rules — Lens",
      "role": "instructions",
      "edit": "text"
    },
    {
      "match": "README.md",
      "label": "Lens",
      "role": "readme",
      "edit": "text"
    },
    {
      "match": "docs/*.md",
      "label": "Docs",
      "role": "docs",
      "edit": "text"
    }
  ],
  "landing": {
    "widgets": [
      {
        "type": "distribution",
        "collection": "decisions",
        "by": "status",
        "label": "Decisions"
      },
      {
        "type": "latest",
        "collection": "decisions",
        "by": "doc.date",
        "show": "{doc.id} — {doc.title}",
        "label": "Latest decision"
      },
      {
        "type": "documents",
        "label": "Key docs",
        "roles": [
          "instructions",
          "readme"
        ]
      }
    ]
  }
}
```

## Keeping this file up to date

This section is for the coding agents that work in this repository. Do this silently, as part of the work.

1. **When it changes.** Update the declaration in the same change that adds, moves, renames or removes a kind of document (a new folder of specs, a new skill, a new log), or that adds, renames or removes a front-matter field or a status value.
2. **What it holds.** Kinds and how to show them: `collections` for many files of one kind, `documents` for single files, `vocabularies` for fixed values such as statuses, `landing` for the project card. Never individual files, counts, statuses or dates: Lens reads those from the repository.
3. **Every Markdown file belongs somewhere.** Each `.md` file should match a collection or a document entry, or an `ignore` glob. Lens shows unmatched files as "undeclared".
4. **Colours are token names:** `blue`, `mint`, `sun`, `lilac`, `rose`, `tangerine`, `stone`, `stone-soft`.
5. **Keep it valid.** The `json lens` block is strict JSON. The format: https://github.com/sdlc-experts/lens/blob/main/docs/LENS_FORMAT.md.
6. **Lens's own edits.** Lens may rewrite this file by pull request when it onboards the repo or on a Lens release. Keep your changes inside the declaration, so the two never fight.
