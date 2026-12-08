import { clip, gistOf, repeatsTitle } from './gist.js';

const g = (body: string, title = 'A made-up document title') => gistOf({ title, body });

describe('gistOf (no layout assumed, D-033)', () => {
  it('takes the first paragraph that says something, skipping headings', () => {
    expect(g('# Storage\n\n## Overview\n\nThe API keeps every record in one table. Reads are cached by content hash. A third sentence.')).toBe(
      'The API keeps every record in one table. Reads are cached by content hash.',
    );
  });

  it('uses a bullet when the document is a list, joining nested bullets to their parent', () => {
    expect(g('- **Rotate keys monthly**, through the secret store:\n  - never by hand.')).toMatch(/^Rotate keys monthly, through the secret store: never by hand/);
  });

  it('skips quotes, tables, code, italic notes and bare links', () => {
    const body = '> "Quoted words from someone."\n\n| a | b |\n|---|---|\n\n```\ncode here that is long enough\n```\n\n*An italic note about where this came from.*\n\nSee https://example.com/a-long-link\n\nWorkers retry failed jobs three times before alerting.';
    expect(g(body)).toBe('Workers retry failed jobs three times before alerting.');
  });

  it('turns an introducing colon into a full stop', () => {
    expect(g('The service exposes three read endpoints and one write:')).toBe('The service exposes three read endpoints and one write.');
  });

  it('returns nothing, never the title, when the body only restates it or is empty', () => {
    expect(g('Use one table for everything', 'Use one table for everything')).toBe('');
    expect(g('## Only headings\n\n### Here')).toBe('');
  });

  it('knows no names, labels or ID formats', () => {
    expect(g('**Decided:** short.\n\nD-001 is referenced here, and this line is the first one long enough.')).toBe(
      'D-001 is referenced here, and this line is the first one long enough.',
    );
  });
});

describe('clip and repeatsTitle', () => {
  it('keeps at most two sentences and cuts long text at a word', () => {
    expect(clip('One. Two. Three.')).toBe('One. Two.');
    expect(clip('word '.repeat(100), 30).endsWith('…')).toBe(true);
    expect(clip('Use e.g. caching. Then more.')).toBe('Use e.g. caching. Then more.');
  });

  it('compares without case, markup or punctuation', () => {
    expect(repeatsTitle('**Use** one table!', 'use one table')).toBe(true);
    expect(repeatsTitle('Use two tables', 'use one table')).toBe(false);
  });
});
