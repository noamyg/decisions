---
id: "D-015"
title: "Design direction: restrained utility UI per the VectorLab UX skills; no glass, gradients, glows or decorative motion"
status: "Superseded"
status_note: "by D-022"
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: ["D-022"]
brief_conflict: false
tags: ["design", "ui"]
---

# D-015 — Design direction · Superseded by D-022

Context: the first UI was built to look sleek, and it collected the usual AI-generated clichés: an aurora background, glassmorphism, multi-hue gradient CTAs and gradient headings, glows, pill-wrapped metadata, a KPI strip on a list page, a card grid as the index, and blur/rise/spring entry animations. Those animations left content near-invisible in a background tab. Noam asked for the best anti-slop UI/UX skill to be applied. The pick was **VectorLab UI/UX Skills** (`anti-slop`, `ux-audit` and the domain skills), with no `.ux-profile.md`, so the catalog defaults apply (Stripe aesthetic, default ban list, WCAG AA).

## Decision
- **Surfaces:** a dark neutral L0–L3 scale separated by 1px borders and a top-edge highlight. No `backdrop-filter`, blobs, glows or hard shadows (anti-slop S3–S7, colour-palette).
- **One accent hue** (`#5e6ad2`) for interaction only: primary button, links, selection, focus. Decision status is a small semantic dot plus text, never a pill or a fill (anti-slop S8).
- **Type:** Inter 400/500/600 only. Body 16 / secondary 14 / meta 12, nothing under 12px. Headings 1.2–1.25 line-height, prose 1.6 at a 72ch measure. The 4/8pt grid throughout (typography, spacing).
- **Page patterns:**
  - Repositories is a **List / Index**: heading and one sentence, labelled search plus one "Show" filter, active-filter chips, a framed table with hairlines, the default sort shown, pagination always on.
  - A repository is a **Split Pane**: compact list (no headers, no sort), one Filters popover, the selection updates the right pane, and arrow keys and Enter work. On narrow screens the list is full width and a tap opens the full detail.
- **Surfaces:** Change status is a **slide-over** (a <10s task), not a centred modal. A native modal `<dialog>` traps focus, and focus returns to the trigger on close.
- **Motion:** tokens 100/150/200/300ms, ease-out on enter and ease-in on exit, transform/opacity only. No infinite decorative loops (only the functional spinner and skeleton shimmer). Reduced motion is instant.
- **Copy:** verb-first buttons. Errors say what happened and how to recover, with **Copy error details** for the raw GitHub response. Every empty state has a header, one sentence and an action.
- **Hit targets:** 44px for buttons, inputs, rows, chips, sort headers and text-button links.

## Rejected
- **Keeping the aurora/glass look and toning it down.** The skills ban it outright on app paths.
- **A light theme.** The dark L0–L3 scale meets the same rules, and switching themes is a separate decision.

## Consequences
- The UI looks plainer. It reads as a tool rather than a landing page, and the data (status, lineage, conflicts) carries the visual weight.
- New UI work runs `ux-audit` before it is called done.

## Updates
- 2026-12-06: superseded by [D-022](D-022-design-follows-the-sdlc-experts-site.md). The UI now follows the SDLC Experts site design. Page patterns, copy, hit targets and motion rules carry over.
