---
id: "D-030"
title: "Everything AI wrote or does in the analysis gets the AI glow (.card-ai, .btn-ai)"
status: "Decided"
status_note: null
date: "2026-12-07"
stage: null
supersedes: []
superseded_by: []
brief_conflict: false
tags: ["ui", "design", "analysis"]
---

# D-030 — The whole AI analysis gets the AI glow · Decided

Context: Noam said: "make the whole ai analysis have the ai glow. style it and keep it in design." Until now only the "Analyze decision" button had the halo (`.btn-ai`); the design system allowed a gradient and blur there and nowhere else.

- **Decided:** the analysis card, the conflicts card and their loading placeholders use a new design-system class, **`.card.card-ai`**: a flat white card with its ink outline and pop, over the same turning halo as `.btn-ai`, slower (16 s a turn) and fast while loading (`.busy`). "Find conflicts" becomes a `.btn-ai` too, since it also starts AI work.
- **In the design system first (D-025):** `.card-ai` was added to sdlc-experts/design v1.3, with DESIGN.md's "no gradients and no blur" exception widened from the AI button to AI buttons and AI-written cards. Reduced motion stops the halo; forced colors show a plain outlined card.
- The cards sit 24 px apart so the halos have room.

## Rejected
- **Styling the glow in this app:** D-025 puts new components in the shared design system, never in an app.
- **One glowing wrapper around both cards:** the conflicts card appears later, on request; each AI card glowing on its own reads clearer.

## Updates
- **2026-12-07:** Noam: "skeleton of ai working too. make the lines of the skeleton glow." The loading lines inside an AI card now glow lilac and shimmer in the halo's colors (`.card-ai .skeleton`, sdlc-experts/design v1.4). No change in this app: its placeholders already are `.card-ai.busy`.
