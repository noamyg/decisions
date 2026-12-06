---
id: "D-022"
title: "Design follows the SDLC Experts site: light colour blocks, ink outlines, offset shadows, the site's fonts and colour roles"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: ["D-015"]
superseded_by: []
brief_conflict: false
tags: ["design", "ui"]
---

# D-022 — Design follows the SDLC Experts site · Decided

Context: the UI is served on decisions.sdlc-experts.com (D-020), next to sdlc-experts.com, but it used its own dark look (D-015). Noam asked for a redesign that uses the design decisions of the site repository (`sdlc-experts/site`). That repo has no decision log. Its design decisions are in its commits and its `site.css`:
- "Redesign: bold color blocks, new type": lilac, electric blue, mint and tangerine blocks, ink outlines, offset shadows, Bricolage Grotesque and Instrument Sans, self-hosted.
- "Color roles": tangerine is the single action colour; mint marks human approval gates.
- The logo is an S-shaped branch between two commits, in the header and as the favicon.
- Accessibility: skip links, a visible focus ring, an increase-contrast mode, WCAG 2.1 AA.
- The terminal block has a solid cursor that does not blink.

The pre-redesign `main` is tagged `pre-redesign` so it can be restored.

## Decision
- **Palette and surfaces:**
  - The site's tokens: ink `#17151F`, paper `#F2F3F7`, white, lilac `#C9B8FF`, lilac-soft, blue `#3355FF`, mint `#9EF0C8`, tangerine `#FF6B3D`, muted `#4A4658`.
  - The canvas is paper. Cards are white with a 2px ink outline, an 18px radius and a 6px offset ink shadow.
  - The header is a lilac block with an ink rule.
- **Colour roles (as on the site):**
  - Tangerine is the single action colour: primary buttons, the selected row and filter counts.
  - Mint marks human approval gates: the "Human gate" sticker on Change status and a pending status pull request.
  - Blue is the 3px focus ring and the logo.
  - Lilac is the selection and highlight colour.
  - Links are ink and underlined.
- **Type:** Bricolage Grotesque 600/800 for headings and Instrument Sans 400/500/600 for text, self-hosted from the site's files (SIL OFL licences included). No Google Fonts request. App density keeps body text at 16px rather than the site's 18px.
- **Controls:**
  - Buttons are ink-outlined pills with an offset shadow that lift on hover and press in on click.
  - Inputs have 2px ink outlines. Chips and the "Human gate" label are stickers.
- **Status:** a dot with an ink outline plus text, never colour alone. The status bar is a chunky outlined bar with ink dividers between the segments.
- **Terminal block:** the "API offline" notice shows `npm run api` in the site's terminal block, with a solid mint cursor that does not blink.
- **Kept from D-015:**
  - Page patterns: List / Index, Split Pane, slide-over.
  - Copy rules, 44px hit targets and motion tokens; motion is transform and opacity only, and instant with reduced motion.
- **Accessibility:**
  - A skip link and a 3px blue focus ring.
  - With `prefers-contrast: more`, secondary text becomes ink. Under forced colours, the outlines use CanvasText.
  - Text colours are ≥4.5:1 on paper and white.

## Rejected
- **Keeping the dark theme and only swapping the accent.** It would still not look like the site it sits next to.
- **Copying the site's 18px body and 56px buttons.** They suit a marketing page. A dense tool keeps 16px text and 44px targets.
- **Tangerine for the "Proposed" status.** Tangerine is reserved for actions, so Proposed is a yellow dot.

## Consequences
- The app and sdlc-experts.com read as one brand.
- D-015 is superseded: its look is replaced, but its page patterns and interaction rules carry over.
- To go back, restore the `pre-redesign` tag.

## Updates
- 2026-12-06 (replaced by the next entry): **AI actions glow.** At Noam's request, Analyze decision is an AI-glow button. It is the site's ink pill with its offset shadow, ringed by a slowly turning gradient of all four site colours (lilac, blue, mint, tangerine), with a soft blurred halo of the same colours and a mint sparkle icon. The ring turns faster while the analysis runs. It is still under reduced motion and plain under forced colours. The four-colour ring marks AI work only, so Analyze leaves tangerine. Tangerine stays the colour for every other action.
- 2026-12-06: **The AI glow drops the black fill.** Noam: the black looked wrong; keep the bright, pastel look. The site never uses an ink-filled button or a gradient fill. It uses flat colour blocks (tangerine, lilac, mint, blue) with ink lines and offset shadows. So Analyze decision is now a flat **lilac** pill with ink text, the 2px ink line and the offset ink shadow, like every site button. The glow is a soft blurred halo behind it in the site's pastels (lilac, mint, soft blue, peach). The halo turns slowly, and grows and turns faster on hover and while the analysis runs. Reduced-motion and forced-colours rules are unchanged.
- 2026-12-06: **One viewport, no page scroll.** Noam: the body must never scroll; the app is always exactly 100vh. `html`/`body` are fixed at 100% with `overflow: hidden`. The shell is a 100dvh flex column: header, then `main`, which pages fill. Only inner regions scroll:
  - the repositories table, with a sticky header row and the pager pinned below;
  - the decision list and the decision detail.
  `main` scrolls only as a fallback when a screen is too small for the layout (phones, where the list is full width). Before this, the repository page overflowed by about 50px (its fixed `100vh - 200px` no longer matched the taller header) and the repositories page scrolled its whole table.
- 2026-12-06: **Generic placeholders.** Inputs describe what they search, with no examples ("e.g. madlan" pointed at one repository). Repositories: "Search repositories by name". Decisions: "Search by ID or words".
- 2026-12-06: **The look now comes from the shared design system** ([D-025](D-025-the-ui-uses-the-shared-design-system.md)). The palette, fonts and component styles described here are no longer defined in this repo; they are linked from sdlc-experts/design. The design direction is unchanged. Two colour roles changed to match the design system: the filter count is ink and the selected row has an ink edge (tangerine is the primary action and the hover underline of a link). The fonts are served by the design system instead of this app; there is still no Google Fonts request.
