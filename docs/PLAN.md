# Build plan

> **Every milestone ends at a checkpoint:** its "Done when" items are all verified, with evidence shown (D-007). Noam reviews; Claude commits/pushes only when Noam says (D-005).
> A milestone does not start until the one before it is done, unless Noam approves it as a decision.

| # | Milestone | Done when | Status |
|---|-----------|-----------|--------|
| M0 | Project method in place (this kit) | Brief, spec, plan, architecture and decision docs exist. `npm run decisions` regenerates the index and exits 0. | Done (2026-12-06) |
| M1 | Working app on localhost + GitHub Pages | The API lists noamyg's repos, scans Madlan (136) and Ricky (52), and runs an analysis. A status change opens an app-authored PR (verified on this repo, never on Madlan/Ricky). The UI is published to GitHub Pages and loads data from the local API. | In review: every item was verified on 2026-12-06 except Pages → local API in a real browser. The pane used for testing blocks public→localhost requests (`ERR_BLOCKED_BY_CLIENT`). The API answers the CORS and Private Network Access preflight correctly. Noam to confirm in Chrome. |
| M2 | GitHub sign-in (the custom domain moved forward, D-020) | Sign in with GitHub (OAuth through the App) replaces the env token. Repos are listed per signed-in user. The UI is served on `lens.sdlc-experts.com` (done early, D-020; renamed from decisions.sdlc-experts.com in D-031). | |
| M3 | Quality gate in CI | `typecheck`, `lint`, `test`, `build` and `decisions` run green in CI on every push and PR. Web lint and unit tests are added. Secret scanning runs in CI. | |
