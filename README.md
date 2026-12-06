# Decisions Lens

See every decision in your repositories in one place: what is in force, what replaced what, and where two decisions might disagree.
It reads decision logs in the Madlan/Ricky format (`docs/decisions/D-NNN-slug.md` with `key: <JSON>` front matter).

- **Repo:** https://github.com/sdlc-experts/decisions
- **UI:** https://decisions.sdlc-experts.com/ (Angular 22, GitHub Pages). It needs the local API running.
- **API:** NestJS on `http://localhost:3000/api`, acting as the owner through an env token. Status-change PRs are opened by the **Decisions Lens GitHub App**.

## Run it

```bash
npm run setup                     # install apps/api and apps/web
cp apps/api/.env.example apps/api/.env.local   # then fill GITHUB_TOKEN (e.g. `gh auth token`)
npm run api                       # API on http://localhost:3000
npm run web                       # optional: UI on http://localhost:4200 (or use the Pages site)
```

The GitHub App's credentials live in `apps/api/.env` and `apps/api/secrets/` (both git-ignored). They were created with `node scripts/create-github-app.mjs`.

## Quality gate

`npm run typecheck` · `npm run lint` · `npm test` · `npm run build` · `npm run decisions`

## Docs

[Brief](docs/BRIEF.md) · [Spec](docs/SPEC.md) · [Plan](docs/PLAN.md) · [Architecture](docs/ARCHITECTURE.md) · [Decisions](docs/DECISIONS.md)
