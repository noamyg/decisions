import Anthropic from '@anthropic-ai/sdk';
import { Logger } from '@nestjs/common';
import { config } from '../config.js';
import { OpenAiHttpError } from './openai-client.js';
import { SUMMARY_EFFORT, SUMMARY_MODEL, SUMMARY_SCHEMA, type SummaryCall } from './summarizer.js';
import { ANALYSIS_SCHEMA } from './untrusted.js';

/**
 * The only place that holds the Anthropic key (D-006, D-026). It comes from ANTHROPIC_API_KEY in the
 * git-ignored env files, goes to the SDK and nowhere else: it is never logged, returned or put in a prompt.
 */
let client: Anthropic | null = null;

export function claudeConfigured(): boolean {
  return !!config.llm.anthropicKey;
}

function claude(): Anthropic {
  client ??= new Anthropic({ apiKey: config.llm.anthropicKey, maxRetries: 1, timeout: 45_000 });
  return client;
}

function textOf(message: Anthropic.Message): string | null {
  if (message.stop_reason === 'refusal' || message.stop_reason === 'max_tokens') return null;
  return message.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
}

/** One summary request: Claude Haiku 5.5, low effort, thinking off, no tools, reply constrained to {"summary": string}. */
export const callClaudeForSummary: SummaryCall = async ({ system, user }) => {
  const message = await claude().messages.create({
    model: SUMMARY_MODEL,
    max_tokens: 1000, // the summary itself is ~80 tokens
    thinking: { type: 'disabled' },
    system,
    messages: [{ role: 'user', content: user }],
    output_config: { effort: SUMMARY_EFFORT, format: { type: 'json_schema', schema: SUMMARY_SCHEMA } },
  });
  return textOf(message);
};

/** Conflicts and best-practice checks (D-027, D-028): the same model and settings as the summary, reply constrained to ANALYSIS_SCHEMA. */
export async function callClaudeForAnalysis(system: string, user: string): Promise<string | null> {
  const message = await claude().messages.create(
    {
      model: SUMMARY_MODEL,
      max_tokens: 6000,
      thinking: { type: 'disabled' },
      system,
      messages: [{ role: 'user', content: user }],
      output_config: { effort: SUMMARY_EFFORT, format: { type: 'json_schema', schema: ANALYSIS_SCHEMA } },
    },
    { timeout: 120_000 },
  );
  return textOf(message);
}

/**
 * What went wrong, without the error's message: an API error text can quote the request, and nothing
 * from a failed call belongs in a log line beyond its kind and HTTP status.
 */
export function describeLlmError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'the API key was rejected (401)';
  if (e instanceof Anthropic.PermissionDeniedError) return 'the API key lacks permission (403)';
  if (e instanceof Anthropic.RateLimitError) return 'rate limited (429)';
  if (e instanceof Anthropic.APIConnectionError) return 'could not reach the API';
  if (e instanceof Anthropic.APIError) return `API error ${e.status ?? 'unknown'}`;
  if (e instanceof OpenAiHttpError) return `API error ${e.status}`;
  return e instanceof Error ? e.name : 'unknown error';
}

export const llmLog = new Logger('Llm');
