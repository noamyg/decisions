# Spec — v1

> What is built, in the user's terms. Every section cites the decisions behind it (D-xxx).
> Serves [BRIEF.md](BRIEF.md).

## 1. Users and surfaces
- **One user for now: the owner (noamyg)** ([D-009](decisions/D-009-phase-1-auth-is-the-owners-env-token-github-sign-in-is-phase-2.md)). No sign-in screen. The local API acts as noamyg.
- **Web UI** (Angular), served from GitHub Pages or `ng serve`. It talks to the API on `http://localhost:3000` ([D-008](decisions/D-008-stack-angular-ui-on-github-pages-nestjs-api-on-localhost.md)).

## 2. Inputs and behaviour
- **Repositories page.** Lists every repository noamyg owns, plus the repositories he can access in his organizations, grouped by account ([D-016](decisions/D-016-show-repos-from-the-owners-organizations.md)). For each one it shows:
  - **No app access**, when the Decisions Lens GitHub App is not installed on it, with a "Grant access" link ([D-010](decisions/D-010-github-app-is-the-access-boundary-and-the-pr-author.md));
  - **No decision log**, when no `D-NNN-*.md` files are found;
  - otherwise a status bar. The per-status numbers (and the total) appear only when the bar is hovered or focused.
- **Decision log page** (`/r/:owner/:repo`). Shows all decisions with ranked search (`/`): an ID such as `D-111` jumps to that decision, other decisions that mention it can be shown on request, words match in any order by prefix with small typos tolerated, `"phrases"` match exactly, and matches are highlighted. It also has status and tag filters, and keyboard navigation (`j`/`k`/`esc`). With nothing selected, it shows an overview: a status donut, "worth a look" flags and the most recent decisions.
- **Decision detail** (`/r/:owner/:repo/:id`). Shows the status, date, tags and rendered body. Links to other decisions open in the app.
  - **Supersede links are explicit**: a "Superseded by …" banner, a "Replaces …" banner, a lineage strip of the chain, and "Referenced by".
- **Change status.** Pick a status. A preview shows the exact diff, then a **pull request is opened by the GitHub App** that changes only the status ([D-010](decisions/D-010-github-app-is-the-access-boundary-and-the-pr-author.md), brief #2). A decision that has `superseded_by` must stay `Superseded`, so other statuses are disabled for it.
  - **A waiting change stays visible.** While a status pull request is open, the decision shows it and the list marks the row, also after a reload. This is read from GitHub's open pull requests on each scan; nothing is stored ([D-024](decisions/D-024-waiting-status-changes-are-read-from-open-pull-requests.md)).
- **Analyze.** Opens with one or two sentences on what the decision does, written by AI (Claude Haiku 5.5, [D-028](decisions/D-028-analysis-runs-on-claude-haiku-and-the-ui-does-not-name-the-model.md)) when a key is set ([D-026](decisions/D-026-claude-writes-what-this-decision-does.md)) and picked from the text by rules otherwise, then runs best-practice checks with a score, by the same AI when a key is set and by built-in rules otherwise. Beneath it, **Find conflicts** lists conflicts with other decisions (contradiction, overlap, broken supersede link, stale reference) only when asked for ([D-029](decisions/D-029-conflicts-are-found-on-request-after-the-analysis.md)). The UI says "AI" and never names the model ([D-027](decisions/D-027-claude-finds-conflicts-and-checks-best-practices.md), [D-011](decisions/D-011-analysis-is-provider-agnostic-built-in-rules-optional-llm.md)).

## 3. Failure handling
- **API not running:** a banner in the UI explains how to start it, with a Retry button.
- **GitHub errors:** shown inline, with GitHub's message (no secrets).
- **The status PR fails:** the dialog stays open and shows the error, and nothing is half-written. The branch is created only after the commit exists.

## 4. Out of scope (with reason)
- Sign-in for other users, and the custom domain: Phase 2 ([D-009](decisions/D-009-phase-1-auth-is-the-owners-env-token-github-sign-in-is-phase-2.md), [D-013](decisions/D-013-custom-domain-decisions-noamyg-com-is-deferred-to-phase-2.md)).
- Editing anything besides the status: brief #2.
- Hosting the API anywhere but localhost: brief #3.
