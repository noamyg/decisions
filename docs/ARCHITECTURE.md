# Architecture — v1

> How and why. Every choice cites its decision (D-xxx). Serves [BRIEF.md](BRIEF.md).

## 1. The picture

```
Browser (GitHub Pages or localhost:4200)            noamyg's machine                         GitHub
┌──────────────────────────────┐   HTTP    ┌─────────────────────────────┐   REST/GraphQL   ┌──────────────┐
│ Angular 22 UI (apps/web)     │ ────────▶ │ NestJS API (apps/api) :3000 │ ───────────────▶ │ repos, trees │
│ signals, zoneless, OnPush    │           │ env token reads             │                  │ blobs        │
└──────────────────────────────┘           │ App installation token      │ ──── PR ───────▶ │ pull request │
                                           │ writes status PRs           │                  └──────────────┘
                                           └─────────────────────────────┘
```

## 2. Stack
- **UI:** Angular 22 (standalone, signals, zoneless, `OnPush`, new control flow, `linkedSignal`, `animate.enter`/`animate.leave`, router view transitions). Markdown is rendered with `marked`, and Angular sanitizes the output ([D-008](decisions/D-008-stack-angular-ui-on-github-pages-nestjs-api-on-localhost.md)).
- **API:** NestJS 12 on Node 26, ESM. No other runtime dependencies: env loading, the GitHub client and the App JWT signing are each a few lines of Node built-ins ([D-004](decisions/D-004-engineering-rules-and-quality-gate.md)).

## 3. Boundaries
- `GithubService` is the only thing that talks to GitHub.
- `decision-parser.ts` and `status-change.ts` are pure functions with unit tests. They are the only code that understands the log format, and it is tolerant: non-JSON values and missing front matter are accepted.
- The analysis is an interface with two implementations: built-in rules (always on) and an LLM adapter. With `ANTHROPIC_API_KEY` set, Claude Haiku 5.5 (low effort, thinking off) checks best practices with the summary, and finds conflicts in a separate request made only on "Find conflicts" ([D-029](decisions/D-029-conflicts-are-found-on-request-after-the-analysis.md), [D-028](decisions/D-028-analysis-runs-on-claude-haiku-and-the-ui-does-not-name-the-model.md)) ([D-027](decisions/D-027-claude-finds-conflicts-and-checks-best-practices.md)); an OpenAI-compatible endpoint is used only when it is the only key ([D-011](decisions/D-011-analysis-is-provider-agnostic-built-in-rules-optional-llm.md)).
- "What this decision does" is a separate, small request to Claude Haiku 5.5 when `ANTHROPIC_API_KEY` is set. It is Claude only, not swappable (⚠ brief constraint 5, Noam's call). `claude-client.ts` is the only code that holds that key. The API reports AI output as `ai` and never sends the model's name to the browser ([D-026](decisions/D-026-claude-writes-what-this-decision-does.md)).

## 4. Failure handling
- Scans are cached for 60 s per repo on the API and for the session in the UI. "Refresh" re-reads from GitHub.
- A status change builds a single commit (Git Data API) and only then creates the branch and the PR, so a failure leaves nothing behind.
- If the LLM fails, the built-in result is returned. This holds for the summary too: no key, an error or an unusable reply shows the built-in sentence.

## 5. Where the next phase plugs in
- **Sign-in:** the App already has a client id, a client secret and an OAuth callback URL (`http://localhost:3000/api/auth/callback`). Phase 2 replaces the env token with per-user tokens in `GithubService`.
- **Domain:** done. The Pages site has the custom domain `lens.sdlc-experts.com` (D-020, D-031); Pages deploys through Actions, so no `CNAME` file is needed.
