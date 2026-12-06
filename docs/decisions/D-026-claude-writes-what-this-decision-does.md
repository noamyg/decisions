---
id: "D-026"
title: "Claude writes \"What this decision does\" (not swappable)"
status: "Decided"
status_note: null
date: "2026-12-06"
stage: null
supersedes: []
superseded_by: []
brief_conflict: true
tags: ["analysis", "llm", "security"]
---

# D-026 — Claude writes the summary · Decided ⚠

Context: the built-in summary picks a sentence out of the decision by rules (D-011). On Madlan D-066 it showed the "Source: a side session with Noam…" note. Noam: "the whole idea is to take what's written in that decision and summarize it", then "I want LLM call there… ACTUALLY USE CLAUDE (Opus 5.5 low) to get actual summary", with the key "on env vars uncommitted just like the github keys" and "nothing leaks".

- **Decided:** "What this decision does" is written by **Claude Opus 5.5 at low effort** (`claude-opus-5-5`, `output_config.effort: "low"`), one request per decision, through the official `@anthropic-ai/sdk`. The model is fixed in code, not configurable.
- **⚠ Brief constraint 5** says the analysis is provider-agnostic and the LLM swappable. The summary names one provider and one model. Raised with Noam, who first chose "Make it swappable", then: "Do it with Claude. not swappable." The built-in rules still work without any LLM, and the optional full analysis (D-011) stays provider-agnostic.
- **Fallback:** with no key, or when the call fails, is declined or returns nothing usable, the built-in rules' sentence is shown. The panel says which one wrote it ("Written by Claude Opus 5.5" or "Picked from the text by built-in rules").
- **Cost control:** a summary is kept in memory per decision text, so re-opening a decision does not call Claude again, and concurrent requests share one call. It is asked for again after an API restart or when the text changes. One retry, 45 s timeout.
- **The full LLM analysis (D-011) is now opt-in.** Until now any LLM key switched it on. Setting the Anthropic key for the summary would have started a second, larger request per decision that Noam did not ask for, so it runs only with `LLM_ANALYSIS=on`. *Replaced by D-027: Noam asked for Claude to do it, so the key turns it on and the flag is gone.*

## The key
- `ANTHROPIC_API_KEY` lives only in `apps/api/.env.local` (git-ignored, D-006). `.env.example` lists the name with no value.
- One file reads it, `apps/api/src/analysis/claude-client.ts`, and hands it to the SDK. It is never logged, returned by the API or put in a prompt. A test fails if another file starts reading it. (The OpenAI key of the optional full analysis is likewise read only by `openai-client.ts`.)
- A failed call logs its kind and HTTP status only, never the error's message.
- The browser never talks to Anthropic. It gets the finished summary from the API.

## What is sent, and what comes back
- **Sent to Anthropic:** the title and text of the one decision being viewed, nothing else from the repository.
- **Redacted first:** anything shaped like a credential (GitHub and Anthropic/OpenAI-style tokens, AWS access key IDs, Slack tokens, bearer tokens, JWTs, private key blocks, and `password=` / `api_key:` style values).
- **Untrusted text (D-017):** the decision sits inside a per-request random fence, the system prompt says fenced text is data, and the model has no tools.
- **Reply:** constrained by a JSON schema to `{"summary": string}`, then cleaned like every other model field: no URLs, mentions or markup, at most 320 characters, and dropped if it only restates the title.

## Rejected
- **A swappable summary** (another Claude model by env var, or any OpenAI-compatible endpoint): built, then removed on Noam's call, "Do it with Claude. not swappable."
- **Raw `fetch` to the API** (what the optional analysis used): no typed errors, retries or refusal handling. The SDK is the one new dependency; the optional Anthropic analysis call moved to it too.
- **Taking the summary from the full LLM analysis:** a bigger prompt with every other decision's title, and the summary was lost whenever the rest of that answer failed validation.
- **A model fallback when Claude declines:** Noam named the model, so a declined request shows the built-in sentence instead.

## Not verified
No Anthropic key is set on this machine, so no real request has been made yet. The prompt, the cleaning, the cache and the fallback are covered by tests with a stand-in for the call.

## Updates

### Claude Haiku 5.5, and the model is not named in the UI (2026-12-06)
D-028: Noam found Opus 5.5 "way too slow and expensive". The summary now runs on Claude Haiku 5.5 at low effort with thinking off, and the panel says "Written by AI" instead of the model's name.
