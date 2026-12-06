import { config } from '../config.js';

/**
 * Any OpenAI-compatible endpoint, for the optional full analysis only (D-011). The summary is Claude's (D-025).
 * The only place that holds that key (D-006): it goes into the
 * Authorization header of the request and nowhere else.
 */
export class OpenAiHttpError extends Error {
  constructor(readonly status: number) {
    super(`openai ${status}`);
  }
}

export function openAiConfigured(): boolean {
  return !!config.llm.openaiKey;
}

/** One chat completion that must answer with a JSON object. Returns the raw text. */
export async function callOpenAi(system: string, user: string): Promise<string> {
  const res = await fetch(`${config.llm.openaiBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.llm.openaiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: config.llm.openaiModel,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      response_format: { type: 'json_object' },
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new OpenAiHttpError(res.status);
  const data = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
  return data.choices?.[0]?.message?.content ?? '';
}