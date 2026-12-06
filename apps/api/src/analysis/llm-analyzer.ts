import { createHash } from 'node:crypto';
import { config } from '../config.js';
import type { Decision } from '../decisions/decision.model.js';
import type { Analysis, ConflictFinding } from './analysis.model.js';
import { callClaudeForChecks, callClaudeForConflicts, claudeConfigured, describeLlmError, llmLog } from './claude-client.js';
import { callOpenAi, openAiConfigured } from './openai-client.js';
import { AI_ENGINE, SUMMARY_MODEL } from './summarizer.js';
import { buildChecksPrompt, buildConflictsPrompt, newNonce, validateLlmChecks, validateLlmConflicts } from './untrusted.js';

/** Sends a prompt to a model and returns its raw text, or null when it declined or was cut off. */
export type LlmCall = (system: string, user: string) => Promise<string | null>;

const CACHE_SIZE = 300;
const cache = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();

/** For tests. */
export function clearAnalysisCache(): void {
  cache.clear();
  inFlight.clear();
}

const hash = (...parts: string[]) => createHash('sha256').update(parts.join('\n')).digest('hex');
const own = (d: Decision) => `${d.id}|${d.status}|${d.title}|${d.tags.join(',')}|${d.supersedes.join(',')}|${d.supersededBy.join(',')}\n${d.body}`;
const index = (all: Decision[]) => all.map((o) => `${o.id}|${o.status}|${o.title}|${o.tags.join(',')}`).join('\n');

/** One model call per unchanged input; concurrent requests share it. Only answers that pass `keep` are cached. */
function cachedCall(key: string, run: () => Promise<string | null>, keep: (text: string) => boolean): Promise<string | null> {
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  const running = inFlight.get(key);
  if (running) return running;
  const p = run()
    .then((text) => {
      if (text && keep(text)) {
        if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value!);
        cache.set(key, text);
      }
      return text;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, p);
  return p;
}

/** Which model answers: Claude Haiku 5.5 when its key is set (D-028), else an OpenAI-compatible endpoint (D-011), else none. */
function provider(claudeCall: LlmCall): { model: string; name: string; call: LlmCall } | null {
  if (claudeConfigured()) return { model: SUMMARY_MODEL, name: 'Claude', call: claudeCall };
  if (openAiConfigured()) return { model: config.llm.openaiModel, name: 'OpenAI-compatible', call: callOpenAi };
  return null;
}

/**
 * Best-practice checks by a model (D-029), hardened against prompt injection (D-017). Only the decision itself is sent.
 * Returns null when no key is set, the call fails, or the answer does not validate, so the built-in checks stand.
 */
export async function checkWithLlm(d: Decision, base: Analysis, claudeCall: LlmCall = callClaudeForChecks): Promise<Analysis | null> {
  const p = provider(claudeCall);
  if (!p) return null;
  try {
    const text = await cachedCall(
      hash('checks', p.model, own(d)),
      () => {
        const { system, user } = buildChecksPrompt(d, newNonce());
        return p.call(system, user);
      },
      (t) => validateLlmChecks(t, base, AI_ENGINE) !== null,
    );
    const result = text ? validateLlmChecks(text, base, AI_ENGINE) : null; // the API never names the model (D-028)
    if (!result) llmLog.warn(`${p.name} checks were declined or did not validate; using the built-in checks`);
    return result;
  } catch (e) {
    llmLog.warn(`${p.name} checks failed (${describeLlmError(e)}); using the built-in checks`);
    return null;
  }
}

/**
 * Conflicts with the rest of the log by a model, on request (D-029). Sends the decision and the id, status and
 * title of every other decision. Returns null when no key is set, the call fails, or the answer does not validate.
 */
export async function findConflictsWithLlm(d: Decision, all: Decision[], claudeCall: LlmCall = callClaudeForConflicts): Promise<ConflictFinding[] | null> {
  const p = provider(claudeCall);
  if (!p) return null;
  try {
    const text = await cachedCall(
      hash('conflicts', p.model, own(d), index(all)),
      () => {
        const { system, user } = buildConflictsPrompt(d, all, newNonce());
        return p.call(system, user);
      },
      (t) => validateLlmConflicts(t, d, all) !== null,
    );
    const result = text ? validateLlmConflicts(text, d, all) : null;
    if (!result) llmLog.warn(`${p.name} conflicts were declined or did not validate; using the built-in rules`);
    return result;
  } catch (e) {
    llmLog.warn(`${p.name} conflict search failed (${describeLlmError(e)}); using the built-in rules`);
    return null;
  }
}
