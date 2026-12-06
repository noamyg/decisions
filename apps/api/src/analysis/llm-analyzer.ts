import { createHash } from 'node:crypto';
import { config } from '../config.js';
import type { Decision } from '../decisions/decision.model.js';
import type { Analysis } from './analysis.model.js';
import { callClaudeForAnalysis, claudeConfigured, describeLlmError, llmLog } from './claude-client.js';
import { callOpenAi, openAiConfigured } from './openai-client.js';
import { AI_ENGINE, SUMMARY_MODEL } from './summarizer.js';
import { buildPrompt, newNonce, validateLlmAnalysis } from './untrusted.js';

/** Sends the analysis prompt to a model and returns its raw text, or null when it declined or was cut off. */
export type AnalysisCall = (system: string, user: string) => Promise<string | null>;

const CACHE_SIZE = 300;
const cache = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();

/** For tests. */
export function clearAnalysisCache(): void {
  cache.clear();
  inFlight.clear();
}

/** Everything the prompt is built from, so a cached answer is reused only while none of it has changed. */
function inputKey(engine: string, d: Decision, all: Decision[]): string {
  const h = createHash('sha256').update(engine);
  for (const o of [d, ...all]) h.update(`\n${o.id}|${o.status}|${o.title}|${o.tags.join(',')}`);
  h.update(`\n${d.supersedes.join(',')}|${d.supersededBy.join(',')}\n${d.body}`);
  return h.digest('hex');
}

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

/**
 * Conflicts and best-practice checks by a model (D-011, D-027), hardened against prompt injection from
 * decision text (D-017). Claude Haiku 5.5 when ANTHROPIC_API_KEY is set (D-028); an OpenAI-compatible
 * endpoint only when OPENAI_API_KEY is the sole key. Returns null when no key is set, the call fails, or the
 * answer does not validate, so the built-in result stands.
 */
export async function analyzeWithLlm(d: Decision, all: Decision[], base: Analysis, claudeCall: AnalysisCall = callClaudeForAnalysis): Promise<Analysis | null> {
  const model = claudeConfigured() ? SUMMARY_MODEL : openAiConfigured() ? config.llm.openaiModel : null;
  if (!model) return null;
  const provider = claudeConfigured() ? 'Claude' : 'OpenAI-compatible';
  const call: AnalysisCall = claudeConfigured() ? claudeCall : callOpenAi;
  const engine = AI_ENGINE; // the API never names the model (D-028)
  try {
    const text = await cachedCall(
      inputKey(model, d, all),
      () => {
        const { system, user } = buildPrompt(d, all, newNonce());
        return call(system, user);
      },
      (t) => validateLlmAnalysis(t, d, all, base, engine) !== null,
    );
    const result = text ? validateLlmAnalysis(text, d, all, base, engine) : null;
    if (!result) llmLog.warn(`${provider} analysis was declined or did not validate; using the built-in analysis`);
    return result;
  } catch (e) {
    llmLog.warn(`${provider} analysis failed (${describeLlmError(e)}); using the built-in analysis`);
    return null;
  }
}
