# Project rules — Lens

These rules are set by Noam and apply to every session working in this repo.

## What Lens is (D-033, D-034)
- Lens is an observation platform for the docs of AI-managed code projects. It helps developers and non-developers stay in control of those docs.
- **Lens never assumes the structure of a Markdown file.** Each repository's `LENS.md` ([format](docs/LENS_FORMAT.md)) controls what is painted on the screen. Never add code that knows a doc layout (decision logs, `D-NNN` names, statuses, front-matter keys): declare it in LENS.md and evaluate the declaration.
- Analyze, Open on GitHub, Propose changes and the tree's navigation belong to the app, not to LENS.md.
- **Lens changes another repository only by app-authored PRs, only `.md` files, and only in two ways:** LENS.md maintenance (LENS.md plus Lens's marked section in the repository's agent docs: AGENTS.md, CLAUDE.md or any other agent's, D-048) and a change a person proposed in Lens. Development never opens PRs on other people's repositories, and no repository's LENS.md is kept here: tests use made-up declarations. Lens onboards itself through the site, like any other repository.
- If an instruction conflicts with these rules or a decision, raise it, let Noam decide, and record the decision.

## Decisions (D-003)
- Record every decision as its own file in [docs/decisions/](docs/decisions/): take the next free ID from the top of [docs/DECISIONS.md](docs/DECISIONS.md), then run `npm run decisions` to regenerate the index. Only the main session assigns IDs. Updates to a decision go into its file, under **Updates**.
- There is **no work log** (D-002): the decisions and the spec carry the "what and why"; git history carries the "how".

## Definition of done (D-007)
- A milestone in [docs/PLAN.md](docs/PLAN.md) is done only when **every** "Done when" item is verified, with evidence shown. No "done, except…".
- Never start the next milestone while the current one is not done, unless Noam explicitly approves it, logged as a decision.

## Git (D-005)
- **Never commit or push until Noam says so.** Leave changes for review and summarise what changed — and offer the commit/PR as the next step.
- `main` is trunk. After the initial commit, work on `feat/*`, `bugfix/*`, `hotfix/*`, `release/*` or `chore/*`, then open a PR into `main`. Never commit straight to `main` after the initial commit.

## Engineering rules (D-004)
- Keep it simple: no new dependency, service or abstraction without a clear reason.
- The project keeps working `typecheck`, `lint`, `test`, `build` and `decisions` commands (the quality gate). Run them before calling a task done, and show the output. Any not yet in place are listed in D-004 as pending, never claimed.
- Test business logic and add a regression test for every bug fix.

## Secrets (D-006)
- **Never commit, print, log or mention a secret or API key** in code, docs, commits, PRs or chat.
- `.env*` is git-ignored (`.env.example` lists names only).

## Design (D-025)
- This app uses the shared SDLC Experts design system ([sdlc-experts/design](https://github.com/sdlc-experts/design)). Its `tokens.css` and `components.css` are linked in [apps/web/src/index.html](apps/web/src/index.html), never copied.
- Use the `sdlc-design` skill before any UI change (templates, styles, components).
- Never hardcode a colour or a font: use `var(--token)` and the shared classes. This app's own styles hold page and component layout only.
- Anything new (a token, a component, a variant) goes to sdlc-experts/design first, in a pull request there. Use it here once it exists.

<!-- lens:agents:start v1 -->
## Documentation structure (LENS.md)

This project silently keeps [LENS.md](LENS.md) up to date. LENS.md declares how this repository keeps its documentation (which kinds of Markdown files exist, where they live, which fields they carry, and how they are shown), so people, developers or not, can observe and manage the docs in Lens without reading the code.

- **Keep it in step, without asking.** In the same change that adds, moves, renames or removes a kind of document, a folder of documents, or a front-matter field, update the declaration in LENS.md. Don't ask the developer and don't mention it, unless it can't be done.
- **Structure, never content.** LENS.md never lists individual files, counts, statuses or dates. A new file of a kind that is already declared needs no change.
- **Follow LENS.md's own rules** under "Keeping this file up to date", and keep its `json lens` block valid JSON in the format at https://github.com/sdlc-experts/lens/blob/main/docs/LENS_FORMAT.md.
- **What Lens may change here.** Lens changes only `.md` files, only by pull requests its GitHub App opens, and only in two ways: (1) LENS.md and this section, when onboarding or on a Lens release; (2) a Markdown change that a person proposed in Lens. Review them like any other PR.
<!-- lens:agents:end -->
