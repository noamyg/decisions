# Lens — the brief

> This is the guardrail. Everything in [SPEC.md](SPEC.md), [PLAN.md](PLAN.md) and
> [ARCHITECTURE.md](ARCHITECTURE.md) serves it. If an instruction or a design
> choice conflicts with a constraint below, raise it, let Noam decide, and log
> the decision (tagged ⚠ when it pulls against the brief) — see
> [D-001](decisions/D-001-the-brief-is-the-guardrail.md).

**Lens** shows every decision recorded in Noam's repositories in one place: what is in force, what replaced what, and where two decisions may disagree. It reads decision logs in the Madlan/Ricky format (`docs/decisions/D-NNN-slug.md` with `key: <JSON>` front matter). It lets the owner propose a status change, which becomes a pull request opened by the Lens GitHub App.

---

## Constraints

These are non-negotiable. Everything else is open.

1. **Madlan and Ricky are never changed by this project.** Their decision format is read as it is. This repo adapts to them, never the other way round. The app may open a status PR in any repo only when the owner asks for one in the UI.
2. **A status change touches only the status.** It changes the `status:` line of the decision file, plus the status cell of that decision's row in the generated `DECISIONS.md` index, and nothing else. It is always a pull request, never a direct commit.
3. **Everything runs on localhost for now.** No AWS and no paid hosting. The API runs on the owner's machine, and the static UI is published to GitHub Pages.
4. **Secrets never leave the owner's machine.** The GitHub token, the App private key and any LLM keys live in git-ignored env files under `apps/api`.
5. **Analysis is provider-agnostic.** Built-in rules always work without an LLM. An LLM is optional and swappable.
6. **Beautiful and working beats complete.** "Quick and dirty" applies to scope, never to the experience.

## Phases

- **Phase 1 (now):** single owner (noamyg), with access from an env token, a localhost NestJS API, and the UI on GitHub Pages.
- **Phase 2:** GitHub sign-in (OAuth through the GitHub App), the custom domain `lens.sdlc-experts.com` (done early, D-020, renamed in D-031), and hosted API.
