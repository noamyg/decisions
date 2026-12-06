import { clip, gistOf } from './gist.js';

const g = (body: string, title = 'A title stated as the decision') => gistOf({ title, body });

describe('gistOf', () => {
  it('prefers the first content under a "## Decision" heading (Ricky style)', () => {
    const body = '# D-033 — Isolation · Decided\n\nNoam asked about sharing.\n\n## Decision\n\nEach install is a self-contained, isolated backend. Nothing is shared across installations. Packages never ship data.';
    expect(g(body)).toBe('Each install is a self-contained, isolated backend. Nothing is shared across installations.');
  });

  it('uses a decision-like bold label and capitalizes after it (dev-kit style)', () => {
    expect(g('Context: we need storage because of joins.\n\n- **Decided:** the API stores everything in Postgres.\n- **Rejected:** Mongo.')).toBe('The API stores everything in Postgres.');
  });

  it("skips the requester's quote and context blocks (Madlan style)", () => {
    const body = '# D-090 — No agent for clean records\n\n**Noam:** "Disconnect the agent when checks pass."\n\n**The gate:**\n- A record that passes every deterministic check is **verified by code**. The intake agent **never runs** for it.\n- The agent runs otherwise.';
    expect(g(body)).toBe('A record that passes every deterministic check is verified by code. The intake agent never runs for it.');
  });

  it('joins nested bullets to their parent and turns an introducing colon into a sentence', () => {
    const body = '## Decision\n\n- **Ricky offers exactly two models, by codename, which fits the mole identity:**\n  - **Diglett** = `claude-opus-5-5`, the default;\n  - **Dugtrio** = `claude-fable-5-2`.';
    expect(g(body)).toMatch(/^Ricky offers exactly two models, by codename, which fits the mole identity: Diglett = claude-opus-5-5/);
  });

  it('drops a leading tag sentence, skips rejected options and meta lines', () => {
    expect(g('Brief constraint #7. ntfy is pub/sub on a topic, so the phone subscribes once and receives every push.\n\n- **WhatsApp — rejected:** friction.')).toBe(
      'Ntfy is pub/sub on a topic, so the phone subscribes once and receives every push.',
    );
    expect(g('Revises D-095 and D-021.\n\nRules always decide, and the admin sets each outcome.')).toBe('Rules always decide, and the admin sets each outcome.');
  });

  it('returns nothing, never the title, when the body has nothing usable', () => {
    expect(g('- **Brief:** "Live and public."\n- **Gap:** none.', 'Evaluators sign in with seeded accounts')).toBe('');
  });

  it('uses the latest "Update:" line when every other line is context (regression: the summary repeated the title)', () => {
    const body =
      '# D-019 — Evaluator access · Decided\n\n- **Brief:** "Live and public. A URL we can open."\n- **Noam:** the URL opens a login page; users are pre-seeded.\n- **Gap:** evaluators can open the URL but cannot get past it.\n- **Options:** (a) seed evaluator accounts; (b) a shared demo account.\n- **Update:** Noam will ask the task creator for the list of addresses → option (a). Evaluators should get all three roles.';
    expect(g(body, 'Evaluator access behind a login wall → 4 seeded accounts (D-040)')).toBe(
      'Noam will ask the task creator for the list of addresses → option (a). Evaluators should get all three roles.',
    );
  });

  it('drops a summary that only restates the title', () => {
    expect(g('## Decision\n\n**Use Postgres for everything we store.**', 'Use Postgres for everything we store')).toBe('');
  });

  it('removes markup and links', () => {
    expect(g('We use [Postgres](https://postgresql.org) via `pg`, with *no* ORM.')).toBe('We use Postgres via pg, with no ORM.');
  });
});

describe('clip', () => {
  it('keeps at most two sentences and does not split on abbreviations', () => {
    expect(clip('First one, e.g. this. Second one. Third one.')).toBe('First one, e.g. this. Second one.');
  });
  it('cuts long text at a word boundary', () => {
    const out = clip('word '.repeat(100).trim(), 50);
    expect(out.length).toBeLessThanOrEqual(50);
    expect(out.endsWith('…')).toBe(true);
  });
});
