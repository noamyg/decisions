# Project rules — Decisions Lens

These rules are set by Noam and apply to every session working in this repo.

## Guardrails
- [docs/BRIEF.md](docs/BRIEF.md) is the guardrail. Its constraints can't be broken. If an instruction conflicts with it, raise it, let Noam decide, and log the decision tagged ⚠ (D-001).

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
