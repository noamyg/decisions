import { Logger } from '@nestjs/common';
import { config } from '../config.js';
import type { Decision } from '../decisions/decision.model.js';
import type { Analysis } from './analysis.model.js';

/**
 * Provider-agnostic LLM pass. Uses whichever key is configured (Anthropic or any OpenAI-compatible
 * endpoint). Returns null when no provider is configured or the call fails, so the heuristic result stands.
 */
export async function analyzeWithLlm(d: Decision, all: Decision[], base: Analysis): Promise<Analysis | null> {
  const provider = config.llm.anthropicKey ? 'anthropic' : config.llm.openaiKey ? 'openai' : null;
  if (!provider) return null;
  const others = all
    .filter((o) => o.id !== d.id)
    .map((o) => `${o.id} [${o.status}] ${o.title}${o.tags.length ? ` (tags: ${o.tags.join(', ')})` : ''}`)
    .join('\n');
  const prompt = `You review architecture decision records. Analyze the TARGET decision.
1) Conflicts: which other decisions in the log contradict or overlap it while both are active, or have inconsistent supersede links.
2) Practices: check it against modern software development best practices (ADR quality, security, testing, delivery, operability, simplicity, cost, reversibility).
Return ONLY JSON: {"summary": string, "score": 0-100, "conflicts": [{"id","title","status","kind":"contradiction|overlap|link|stale-reference","severity":"high|medium|low","reason"}], "practices": [{"practice","verdict":"pass|warn|fail","note"}]}
Keep notes short and concrete.

TARGET ${d.id} [${d.status}] ${d.title}
supersedes: ${d.supersedes.join(', ') || '-'}; superseded_by: ${d.supersededBy.join(', ') || '-'}
---
${d.body.slice(0, 12000)}
---
OTHER DECISIONS:
${others.slice(0, 20000)}`;
  try {
    const text = provider === 'anthropic' ? await callAnthropic(prompt) : await callOpenAi(prompt);
    const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as Partial<Analysis>;
    return {
      ...base,
      engine: provider === 'anthropic' ? config.llm.anthropicModel : config.llm.openaiModel,
      summary: json.summary ?? base.summary,
      score: typeof json.score === 'number' ? json.score : base.score,
      conflicts: Array.isArray(json.conflicts) ? json.conflicts : base.conflicts,
      practices: Array.isArray(json.practices) ? json.practices : base.practices,
    };
  } catch (e) {
    new Logger('LlmAnalyzer').warn(`LLM analysis failed, using heuristic: ${(e as Error).message}`);
    return null;
  }
}

async function callAnthropic(prompt: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': config.llm.anthropicKey!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: config.llm.anthropicModel, max_tokens: 2000, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error(`anthropic ${res.status}`);
  const data = (await res.json()) as { content: { type: string; text?: string }[] };
  return data.content.map((c) => c.text ?? '').join('');
}

async function callOpenAi(prompt: string): Promise<string> {
  const res = await fetch(`${config.llm.openaiBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.llm.openaiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: config.llm.openaiModel, messages: [{ role: 'user', content: prompt }], response_format: { type: 'json_object' } }),
  });
  if (!res.ok) throw new Error(`openai ${res.status}`);
  const data = (await res.json()) as { choices: { message: { content: string } }[] };
  return data.choices[0].message.content;
}
