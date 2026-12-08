import type { AnalysedDoc } from './analysis.model.js';
import { brokenLinks, checkHeuristically, findConflictsHeuristically, resolveLink, slugOf, type CheckContext } from './heuristic-analyzer.js';

/** Made-up documents: no repository's real layout is assumed (D-033). */
const mk = (path: string, title: string, body: string, extra: Partial<AnalysedDoc> = {}): AnalysedDoc => ({
  path, key: null, title, kind: 'note', facts: [], body, badges: [], refs: [], ...extra,
});
const ctx = (over: Partial<CheckContext> = {}): CheckContext => ({ paths: new Set(['notes/a.md', 'notes/b.md', 'README.md']), keys: null, missingFields: [], unknownValues: [], ...over });
const verdict = (doc: AnalysedDoc, practice: string, c = ctx()) => checkHeuristically(doc, c).practices.find((p) => p.practice === practice)?.verdict;
const words = (n: number) => 'word '.repeat(n);

describe('checks for any document', () => {
  it('passes a titled, linked, reasonable document', () => {
    const doc = mk('notes/a.md', 'Alpha', `# Alpha\n\n## Why\n\n${words(60)}\n\nSee [b](b.md), [readme](../README.md#setup) and [why](#why).\n\n## Setup\n\nx`);
    const r = checkHeuristically(doc, ctx());
    expect(r.path).toBe('notes/a.md');
    expect(r.practices.filter((p) => p.verdict !== 'pass').map((p) => p.practice)).toEqual([]);
    expect(r.score).toBe(100);
    expect(r.engine).toBe('heuristic');
  });

  it('fails links to Markdown files or headings that do not exist, and ignores external and non-Markdown links', () => {
    const doc = mk('notes/a.md', 'A', '# A\n\n[gone](c.md) [up](../../x.md) [anchor](#nowhere) [ext](https://x.example/y.md) [img](pic.png) `[code](z.md)`');
    expect(brokenLinks(doc, ctx().paths)).toEqual(['c.md', '../../x.md', '#nowhere']);
    expect(verdict(doc, 'Links resolve')).toBe('fail');
  });

  it('resolves relative links and GitHub heading anchors', () => {
    expect(resolveLink('docs/a/b.md', '../c.md')).toBe('docs/c.md');
    expect(resolveLink('a.md', '../c.md')).toBeNull();
    expect(slugOf('Set up: the `API` (v2)!')).toBe('set-up-the-api-v2');
  });

  it('warns about long unstructured text, leftovers and very short text', () => {
    expect(verdict(mk('notes/a.md', 'A', `# A\n\n${words(500)}`), 'Structured with headings')).toBe('warn');
    expect(verdict(mk('notes/a.md', 'A', '# A\n\nTODO: write this, TBD.'), 'No leftovers')).toBe('warn');
    expect(verdict(mk('notes/a.md', 'A', '# A\n\nShort.'), 'Focused and readable')).toBe('warn');
  });

  it('fails credentials and anti-patterns in the text', () => {
    expect(verdict(mk('notes/a.md', 'A', `# A\n\ntoken ghp_${'a'.repeat(36)}`), 'No secrets in the text')).toBe('fail');
    expect(verdict(mk('notes/a.md', 'A', '# A\n\nWe commit the .env to git for speed.'), 'Modern engineering practice')).toBe('fail');
  });

  it('checks declared refs, empty fields and vocabulary values only for items', () => {
    const item = mk('notes/a.md', 'A', `# A\n\n${words(60)}`, { key: 'A-1', refs: ['A-2', 'A-9'] });
    const c = ctx({ keys: new Set(['A-1', 'A-2']), missingFields: ['owner'], unknownValues: ['state: Maybe'] });
    expect(verdict(item, 'References resolve', c)).toBe('fail');
    expect(verdict(item, 'Declared fields filled', c)).toBe('warn');
    expect(verdict(item, 'Values are in the vocabulary', c)).toBe('warn');
    expect(verdict(mk('notes/a.md', 'A', `# A\n\n${words(60)}`), 'References resolve')).toBeUndefined();
  });

  it('picks the gist from the text, not the title', () => {
    expect(checkHeuristically(mk('notes/a.md', 'A', '# A\n\nWorkers retry failed jobs three times before alerting.'), ctx()).gist).toBe(
      'Workers retry failed jobs three times before alerting.',
    );
  });
});

describe('conflicts within a collection', () => {
  it('flags a contradiction on the same ground', () => {
    const a = mk('n/1.md', 'Database: use Postgres for storage', 'We need storage because of joins.', { key: '1' });
    const b = mk('n/2.md', 'Database storage: no postgres, use DynamoDB', 'We use no postgres for storage.', { key: '2' });
    expect(findConflictsHeuristically(a, [a, b])[0]).toMatchObject({ path: 'n/2.md', key: '2', kind: 'contradiction' });
  });

  it('skips items linked by a declared ref, in either direction', () => {
    const a = mk('n/1.md', 'Use Postgres database storage', 'x', { key: '1', refs: ['2'] });
    const b = mk('n/2.md', 'Use Postgres database storage', 'x', { key: '2' });
    const c = mk('n/3.md', 'Use Postgres database storage', 'x', { key: '3', refs: ['1'] });
    expect(findConflictsHeuristically(a, [a, b, c])).toHaveLength(0);
  });

  it('flags overlap without a link, and never the document itself', () => {
    const a = mk('n/1.md', 'Cache sessions in Redis cluster', 'x', { key: '1' });
    const b = mk('n/2.md', 'Cache sessions in Redis cluster', 'y', { key: '2' });
    const r = findConflictsHeuristically(a, [a, b]);
    expect(r.map((x) => [x.path, x.kind])).toEqual([['n/2.md', 'overlap']]);
  });
});
