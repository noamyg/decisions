# Lens

An observation platform for the documentation of AI-managed code projects. It helps developers and non-developers stay in control of those docs.

Lens never assumes how a repository keeps its Markdown. Each repository declares that in a root **`LENS.md`** ([format](docs/LENS_FORMAT.md)): which kinds of docs it has, their fields, and how to show them. Lens paints its screens from that declaration: repository cards, a project tree with badges, and each document with **Analyze**, **Open on GitHub** and **Propose changes**. Lens changes a repository only by pull requests from the **Lens GitHub App**, and only `.md` files.

- **Repo:** https://github.com/sdlc-experts/lens
- **UI:** https://lens.sdlc-experts.com/ (Angular 22, GitHub Pages)
- **API:** NestJS. Locally on `http://localhost:3000/api`, acting as the owner through an env token. Hosting on AWS is proposed (D-039).

## Run it

```bash
npm run setup                     # install apps/api and apps/web
cp apps/api/.env.example apps/api/.env.local   # then fill GITHUB_TOKEN (e.g. `gh auth token`)
npm run api                       # API on http://localhost:3000
npm run web                       # optional: UI on http://localhost:4200 (or use the Pages site)
```

Locally the UI calls `/api` on its own origin and `ng serve` forwards it to the API, as hosted Lens will (D-043). If the API runs on another port than 3000, start the UI with `LENS_API_PORT` set to that port.

The GitHub App's credentials live in `apps/api/.env` and `apps/api/secrets/` (both git-ignored). They were created with `node scripts/create-github-app.mjs`.

## Quality gate

`npm run typecheck` · `npm run lint` · `npm test` · `npm run build` · `npm run decisions`

## Docs

[LENS.md format](docs/LENS_FORMAT.md) · [Spec](docs/SPEC.md) · [Plan](docs/PLAN.md) · [Architecture](docs/ARCHITECTURE.md) · [Decisions](docs/DECISIONS.md)
