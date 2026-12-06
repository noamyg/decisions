---
id: "D-025"
title: "The UI takes its look from the shared SDLC Experts design system, linked from sdlc-experts/design, not from local styles"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["design", "ui"]
---

# D-025 — The UI uses the shared design system · Decided

Context: D-022 made the app look like sdlc-experts.com by copying the site's palette, fonts and component styles into `apps/web/src/styles.scss`. The look now has one home, the `sdlc-experts/design` repository (tokens, components, rules in DESIGN.md, a reference page). Noam asked to connect this app to it and to move anything design-related that existed only here into it.


## Decision
- **The app links the design system, it does not copy it.** `index.html` loads `tokens.css` and `components.css` from `https://sdlc-experts.github.io/design/v1/`. The fonts, the logo mark and the favicon come from there too; the local copies are removed.
- **This app's styles are layout only.** No colour and no font is defined here. Component styles use `var(--token)` and the shared classes (`.btn`, `.card`, `.sticker`, `.table`, `.sheet`, `.callout` and so on).
- **What only existed here moved to the design system**, in sdlc-experts/design pull request #1: meaning colours (danger, ok, warn), status marker colours, form fields, the table, the slide-over, callouts, toasts, the AI button and the rest. They are named generically.
- **App density stays (D-022).** The design system gains a compact mode (`<body class="compact">`: 16px text, 44px buttons), so the app does not take the site's 18px text and 56px buttons.
- **Until that pull request is merged**, `apps/web/src/design-fallback.css` carries a copy of its additions, marked `TODO(design PR #1)`. It is deleted after the merge.
- **Guard rails:** the `Design` workflow fails a pull request that adds a hardcoded colour or font; `.claude/settings.json` enables the `sdlc-design` skill; CLAUDE.md has a Design section.
- **Colour roles follow DESIGN.md where D-022 differed.** Tangerine is only the primary action: the filter count is now ink and the selected row has an ink edge. A link's underline still turns tangerine on hover.

## Rejected
- **Keeping a local copy in step by hand.** Two copies drift; that is what the design system exists to stop.
- **Taking the site's 18px text and 56px buttons.** D-022 already rejected them for a dense tool.
- **Vendoring the CSS at build time.** It would work offline, but every design change would need a release here. Linking is the design system's own rule.

## Consequences
- The app's styles and fonts load from `sdlc-experts.github.io` at run time. If that host is down the app is unstyled, and anyone who can merge to sdlc-experts/design can restyle it. This is not the API origin that D-021 removed: the local API's allowed origins are unchanged. The app has no Content Security Policy, so none had to change.
- A design change is made in sdlc-experts/design and reaches this app without a release here.
- Visible changes are small and listed in the pull request with before and after screenshots.

## Updates
- 2026-12-06: **The fallback is removed.** sdlc-experts/design pull request #1 is merged and published, so `apps/web/src/design-fallback.css` and its entry in `angular.json` are deleted. Everything now comes from the linked design system.
