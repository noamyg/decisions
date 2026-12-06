import { parseDecision } from './decision-parser.js';
import { setFrontMatterStatus, setIndexStatus } from './status-change.js';

const madlan = `---\r
id: "D-006"\r
title: "LLM only proposes mappings → replaced by D-011/D-012"\r
status: "Superseded"\r
status_note: null\r
date: "2026-11-24"\r
stage: null\r
supersedes: []\r
superseded_by: ["D-011","D-012"]\r
brief_conflict: false\r
tags: ["llm"]\r
---\r
\r
# D-006 — LLM only proposes mappings\r
\r
Body text.\r
`;

describe('parseDecision', () => {
  it('reads JSON front matter (CRLF)', () => {
    const d = parseDecision('docs/decisions/D-006-llm.md', madlan);
    expect(d).toMatchObject({ id: 'D-006', status: 'Superseded', supersededBy: ['D-011', 'D-012'], tags: ['llm'], date: '2026-11-24' });
    expect(d.body.startsWith('# D-006')).toBe(true);
  });

  it('does not expose stage or brief_conflict (D-023)', () => {
    const d = parseDecision('docs/decisions/D-006-llm.md', madlan.replace('stage: null', 'stage: 14').replace('brief_conflict: false', 'brief_conflict: true'));
    expect(d).not.toHaveProperty('stage');
    expect(d).not.toHaveProperty('briefConflict');
  });

  it('falls back to file name and heading without front matter', () => {
    const d = parseDecision('x/D-042-thing.md', '# D-042 — Use Postgres · Proposed\n\ntext');
    expect(d).toMatchObject({ id: 'D-042', title: 'Use Postgres · Proposed', status: 'Proposed' });
  });

  it('accepts non-JSON values', () => {
    const d = parseDecision('D-001-a.md', '---\nid: D-001\ntitle: Plain\nstatus: Open\ntags: [a, b]\n---\nx');
    expect(d).toMatchObject({ id: 'D-001', title: 'Plain', status: 'Open', tags: ['a', 'b'] });
  });
});

describe('setFrontMatterStatus', () => {
  it('changes only the status line and keeps CRLF', () => {
    const out = setFrontMatterStatus(madlan, 'Withdrawn');
    expect(out).toBe(madlan.replace('status: "Superseded"', 'status: "Withdrawn"'));
  });

  it('does not touch a status: line in the body', () => {
    const t = '---\nid: "D-1"\nstatus: "Open"\n---\nstatus: keep\n';
    expect(setFrontMatterStatus(t, 'Closed')).toBe('---\nid: "D-1"\nstatus: "Closed"\n---\nstatus: keep\n');
  });

  it('refuses files without front matter', () => {
    expect(() => setFrontMatterStatus('# hi', 'Open')).toThrow();
  });
});

describe('setIndexStatus', () => {
  const index = '| ID | Decision | Status |\n| [D-019](decisions/D-019-x.md) | Login \\| wall | Decided (revised) ⚠ |\n| [D-020](decisions/D-020-y.md) | Other | Decided |\n';
  it('replaces the status word, keeping note, flag and escaped pipes', () => {
    const out = setIndexStatus(index, 'D-019', 'Decided', 'Withdrawn')!;
    expect(out).toContain('| [D-019](decisions/D-019-x.md) | Login \\| wall | Withdrawn (revised) ⚠ |');
    expect(out).toContain('| [D-020](decisions/D-020-y.md) | Other | Decided |');
  });
  it('returns null when the row is missing', () => {
    expect(setIndexStatus(index, 'D-999', 'Decided', 'Open')).toBeNull();
  });
});
