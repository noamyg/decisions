import { parseDecision } from '../decisions/decision-parser.js';
import { analyzeHeuristically } from './heuristic-analyzer.js';
import { buildPrompt } from './untrusted.js';

const llm = vi.hoisted(() => ({ anthropicKey: 'test-key' as string | undefined, openaiKey: undefined as string | undefined }));
vi.mock('../config.js', () => ({ config: { llm } }));
const { analyzeWithLlm, clearAnalysisCache } = await import('./llm-analyzer.js');

const mk = (id: string, title: string, body: string) =>
  parseDecision(`docs/decisions/${id}-x.md`, `---\nid: "${id}"\ntitle: "${title}"\nstatus: "Decided"\ndate: "2026-11-01"\n---\n${body}`);

const a = mk('D-001', 'Use Postgres for everything', 'Context: we need joins.\n\n- **Decided:** all data lives in Postgres.');
const b = mk('D-002', 'Store sessions in Redis', 'Sessions live in Redis, not Postgres.');
const all = [a, b];
const base = analyzeHeuristically(a, all);
const answer = JSON.stringify({
  gist: 'All data lives in Postgres.',
  summary: 'D-002 keeps sessions out of Postgres, which contradicts this decision.',
  score: 70,
  conflicts: [{ id: 'D-002', kind: 'contradiction', severity: 'high', reason: 'Sessions are data, and D-002 puts them in Redis.' }],
  practices: [{ practice: 'Rejected alternatives', verdict: 'warn', note: 'No alternatives are listed.' }],
});

describe('analyzeWithLlm', () => {
  beforeEach(() => {
    clearAnalysisCache();
    llm.anthropicKey = 'test-key';
    llm.openaiKey = undefined;
  });

  it("uses Claude's conflicts and checks, labelled only as AI: the model is never named (D-028)", async () => {
    const call = vi.fn(async () => answer);
    const r = (await analyzeWithLlm(a, all, base, call))!;
    expect(r.engine).toBe('ai');
    expect(JSON.stringify(r)).not.toMatch(/claude|haiku|opus|sonnet|anthropic/i);
    expect(r.conflicts).toEqual([expect.objectContaining({ id: 'D-002', kind: 'contradiction', title: 'Store sessions in Redis' })]);
    expect(r.practices).toHaveLength(1);
  });

  it('calls Claude once while nothing it reads has changed, and again when the log changes', async () => {
    const call = vi.fn(async () => answer);
    await Promise.all([analyzeWithLlm(a, all, base, call), analyzeWithLlm(a, all, base, call)]);
    await analyzeWithLlm(a, all, base, call);
    expect(call).toHaveBeenCalledTimes(1);
    const renamed = { ...b, title: 'Store sessions in Postgres' };
    await analyzeWithLlm(a, [a, renamed], base, call);
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('falls back to the built-in result when Claude fails, declines or answers off-schema, and does not cache a failure', async () => {
    const failing = vi.fn(async (): Promise<string | null> => {
      throw new Error('boom');
    });
    expect(await analyzeWithLlm(a, all, base, failing)).toBeNull();
    expect(await analyzeWithLlm(a, all, base, async () => null)).toBeNull();
    expect(await analyzeWithLlm(a, all, base, async () => '{"score": 100}')).toBeNull();
    const ok = vi.fn(async () => answer);
    expect(await analyzeWithLlm(a, all, base, ok)).not.toBeNull();
    expect(ok).toHaveBeenCalledTimes(1);
  });

  it('makes no call without a key', async () => {
    llm.anthropicKey = undefined;
    const call = vi.fn(async () => answer);
    expect(await analyzeWithLlm(a, all, base, call)).toBeNull();
    expect(call).not.toHaveBeenCalled();
  });
});

describe('buildPrompt redaction', () => {
  it('removes credentials from the decision and the titles of the others before they are sent', () => {
    const token = 'ghp_' + 'z'.repeat(36);
    const leaky = mk('D-003', 'Deploy key', `We push with ${token}.`);
    const titled = mk('D-004', `Rotate ${token}`, 'Body');
    const { user } = buildPrompt(leaky, [leaky, titled], 'n0nce');
    expect(user).not.toContain(token);
    expect(user).toContain('[redacted]');
  });
});
