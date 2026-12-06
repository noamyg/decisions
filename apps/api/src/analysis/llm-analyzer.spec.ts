import { parseDecision } from '../decisions/decision-parser.js';
import { checkHeuristically } from './heuristic-analyzer.js';

const llm = vi.hoisted(() => ({ anthropicKey: 'test-key' as string | undefined, openaiKey: undefined as string | undefined }));
vi.mock('../config.js', () => ({ config: { llm } }));
const { checkWithLlm, clearAnalysisCache, findConflictsWithLlm } = await import('./llm-analyzer.js');

const mk = (id: string, title: string, body: string) =>
  parseDecision(`docs/decisions/${id}-x.md`, `---\nid: "${id}"\ntitle: "${title}"\nstatus: "Decided"\ndate: "2026-11-01"\n---\n${body}`);

const a = mk('D-001', 'Use Postgres for everything', 'Context: we need joins.\n\n- **Decided:** all data lives in Postgres.');
const b = mk('D-002', 'Store sessions in Redis', 'Sessions live in Redis, not Postgres.');
const all = [a, b];
const base = checkHeuristically(a, all);
const checks = JSON.stringify({ summary: 'Clear decision; no alternatives listed.', score: 70, practices: [{ practice: 'Rejected alternatives', verdict: 'warn', note: 'No alternatives are listed.' }] });
const conflicts = JSON.stringify({ conflicts: [{ id: 'D-002', kind: 'contradiction', severity: 'high', reason: 'Sessions are data, and D-002 puts them in Redis.' }] });

beforeEach(() => {
  clearAnalysisCache();
  llm.anthropicKey = 'test-key';
  llm.openaiKey = undefined;
});

describe('checkWithLlm', () => {
  it("uses Claude's checks, labelled only as AI: the model is never named (D-028)", async () => {
    const r = (await checkWithLlm(a, base, vi.fn(async () => checks)))!;
    expect(r.engine).toBe('ai');
    expect(r.practices).toHaveLength(1);
    expect(r).not.toHaveProperty('conflicts');
    expect(JSON.stringify(r)).not.toMatch(/claude|haiku|opus|sonnet|anthropic/i);
  });

  it('calls Claude once while the decision is unchanged, and not again when only other decisions change (D-029)', async () => {
    const call = vi.fn(async () => checks);
    await Promise.all([checkWithLlm(a, base, call), checkWithLlm(a, base, call)]);
    await checkWithLlm(a, base, call);
    expect(call).toHaveBeenCalledTimes(1);
    await checkWithLlm({ ...a, body: a.body + '\n- Changed.' }, base, call);
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('falls back to the built-in checks when Claude fails, declines or answers off-schema, and does not cache a failure', async () => {
    const failing = vi.fn(async (): Promise<string | null> => {
      throw new Error('boom');
    });
    expect(await checkWithLlm(a, base, failing)).toBeNull();
    expect(await checkWithLlm(a, base, async () => null)).toBeNull();
    expect(await checkWithLlm(a, base, async () => '{"score": 100}')).toBeNull();
    const ok = vi.fn(async () => checks);
    expect(await checkWithLlm(a, base, ok)).not.toBeNull();
    expect(ok).toHaveBeenCalledTimes(1);
  });

  it('makes no call without a key', async () => {
    llm.anthropicKey = undefined;
    const call = vi.fn(async () => checks);
    expect(await checkWithLlm(a, base, call)).toBeNull();
    expect(call).not.toHaveBeenCalled();
  });
});

describe('findConflictsWithLlm', () => {
  it("returns Claude's conflicts with titles from the log", async () => {
    expect(await findConflictsWithLlm(a, all, vi.fn(async () => conflicts))).toEqual([
      expect.objectContaining({ id: 'D-002', kind: 'contradiction', title: 'Store sessions in Redis' }),
    ]);
  });

  it('calls Claude again when another decision in the log changes', async () => {
    const call = vi.fn(async () => conflicts);
    await findConflictsWithLlm(a, all, call);
    await findConflictsWithLlm(a, all, call);
    expect(call).toHaveBeenCalledTimes(1);
    await findConflictsWithLlm(a, [a, { ...b, title: 'Store sessions in Postgres' }], call);
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('returns null on failure or without a key, so the built-in rules answer', async () => {
    expect(await findConflictsWithLlm(a, all, async () => 'no')).toBeNull();
    llm.anthropicKey = undefined;
    const call = vi.fn(async () => conflicts);
    expect(await findConflictsWithLlm(a, all, call)).toBeNull();
    expect(call).not.toHaveBeenCalled();
  });
});
