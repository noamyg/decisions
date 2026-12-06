import { Logger } from '@nestjs/common';
import { config } from '../config.js';
import type { Decision } from '../decisions/decision.model.js';
import type { Analysis } from './analysis.model.js';
import { buildPrompt, newNonce, validateLlmAnalysis } from './untrusted.js';

/**
 * Provider-agnostic LLM pass (D-011), hardened against prompt injection from decision text (D-017).
 * Returns null when no provider is configured, the call fails, or the answer does not validate,
 * so the built-in result stands.
 */
export async function analyzeWithLlm(d: Decision, all: Decision[], base: Analysis): Promise<Analysis | null> {
  const provider = config.llm.anthropicKey ? 'anthropic' : config.llm.openaiKey ? 'openai' : null;
  if (!provider) return null;
  const { system, user } = buildPrompt(d, all, newNonce());
  try {
    const text = provider === 'anthropic' ? await callAnthropic(system, user) : await callOpenAi(system, user);
    const engine = provider === 'anthropic' ? config.llm.anthropicModel : config.llm.openaiModel;
    const result = validateLlmAnalysis(text, d, all, base, engine);
    if (!result) new Logger('LlmAnalyzer').warn('LLM answer did not validate; using the built-in analysis');
    return result;
  } catch (e) {
    new Logger('LlmAnalyzer').warn(`LLM analysis failed, using heuristic: ${(e as Error).message}`);
    return null;
  }
}

async function callAnthropic(system: string, user: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': config.llm.anthropicKey!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: config.llm.anthropicModel, max_tokens: 2000, system, messages: [{ role: 'user', content: user }] }),
  });
  if (!res.ok) throw new Error(`anthropic ${res.status}`);
  const data = (await res.json()) as { content: { type: string; text?: string }[] };
  return data.content.map((c) => c.text ?? '').join('');
}

async function callOpenAi(system: string, user: string): Promise<string> {
  const res = await fetch(`${config.llm.openaiBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.llm.openaiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: config.llm.openaiModel,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      response_format: { type: 'json_object' },
    }),
  });
  if (!res.ok) throw new Error(`openai ${res.status}`);
  const data = (await res.json()) as { choices: { message: { content: string } }[] };
  return data.choices[0].message.content;
}
