---
id: "D-048"
title: "Agent docs are model-agnostic: Lens recognises every vendor's, and writes its section to the ones a repo has (AGENTS.md when none)"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["lens-md", "onboarding", "agents"]
---

# D-048 — Agent docs are model-agnostic · Decided

Noam: "if we specified claude.md as a requirement, then it's a mistake; it should be model-agnostic." And: repositories "that are empty or contain no evidence of AI (CLAUDE.md, AGENTS.md)" get their own message and style.

Until now D-034, the spec, LENS_FORMAT §6 and the onboarding template assumed one vendor's file: Lens's maintenance section lived "in CLAUDE.md".

## Decision
- **Agent docs are any vendor's.** Lens recognises the instruction files of every common coding agent. The list lives in one place, `apps/api/src/lens/agent-files.ts`, and grows by adding a line:
  - **Markdown:** `AGENTS.md` (the open format many agents read), `CLAUDE.md`, `GEMINI.md` (in any folder), `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md`, `.junie/guidelines.md`.
  - **Other files and folders:** `.cursorrules`, `.cursor/rules/`, `.windsurfrules`, `.windsurf/rules/`, `.clinerules`, `.claude/`, `.gemini/`, `.codex/`, `.kiro/steering/`.
  - Recognising files by their name is a fact about the repository, like its file count. It never assumes how a document is written (D-033).
- **Lens's maintenance section goes to the agent docs a repo already has.** Onboarding and Lens releases write the one marked section (`<!-- lens:agents:start v1 -->` … `<!-- lens:agents:end -->`):
  - into every Markdown agent doc at the repository root;
  - if there is none, into a new `AGENTS.md`.
  - Lens still writes only `.md` files (D-034), so files such as `.cursorrules` are recognised but never written.
- **The landing card says what a repository is:**

  | State | When | Card |
  |---|---|---|
  | **In Lens** | LENS.md exists | a lilac band over a white body, the declared widgets |
  | **Ready to onboard** | agent docs, no LENS.md | white, a "Ready to onboard" sticker, the agent docs found, **Onboard** |
  | **No agent docs** | not AI-managed as far as Lens can see | quiet card, no Onboard |
  | **Empty** | nothing pushed yet | quiet card |
  | **App not installed** | Lens can't read it | quiet card, Grant app access |

  The repo page still opens for every repository, read-only where there is no LENS.md.

## Updates to earlier decisions
- **D-034:** "Lens's marked section in CLAUDE.md" now reads "Lens's marked section in the repository's agent docs".
- **CLAUDE.md** (this repo's rules), **SPEC**, **LENS_FORMAT §6**, **ARCHITECTURE** and **PLAN M7** use the same words.

## Updates
- **2026-12-08, colour (Noam: the lilac card next to grey and white "feels a little weird"; Claude picks, to revisit later if needed):** In Lens cards are white with a lilac band across the top, in the site header's lilac and ink rule. Before, they were filled lilac.
  - **Why the fill clashed:** measured in OKLCH, the page canvas (`--paper`) sits at hue 275° and `--lilac` at 295°. A cool-grey neutral beside a tinted surface shifts its look (simultaneous contrast). A big bright fill also reads louder than its swatch (the Hunt effect). The color-design and colour-palette skills both say large surfaces stay near neutral and colour stays small.
  - **The band** keeps the brand colour, shrinks it to an accent, and keeps every card the same shape.
  - **Design system:** `.card.banded`, `.card-band.lilac`, `.card-body` and `.card.quiet` went to sdlc-experts/design first (v1.5, sdlc-experts/design#5), per D-025.
