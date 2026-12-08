import { parseDecision } from './decision-parser.js';
import { KNOWN_STATUSES } from './decision.model.js';
import { pendingStatusChanges, setFrontMatterStatus, setIndexStatus, statusBranch, type OpenPr } from './status-change.js';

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

  it('does not expose stage or brief_conflict (legacy decision parser, removed in M5)', () => {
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

describe('pendingStatusChanges', () => {
  const repo = 'noamyg/madlan';
  const bot = 'lens-noamyg[bot]';
  const pr = (number: number, ref: string, login = bot, from = repo): OpenPr => ({ number, head: { ref, repo: { full_name: from } }, user: { login } });
  const find = (prs: OpenPr[], author: string | null = bot) => pendingStatusChanges(prs, repo, KNOWN_STATUSES, author);

  it('reads the decision and the target status back from the branch the app writes', () => {
    expect(find([pr(99, statusBranch('D-019', 'Withdrawn', 'mxca1wzg'))])).toEqual([
      { id: 'D-019', to: 'Withdrawn', number: 99, url: 'https://github.com/noamyg/madlan/pull/99' },
    ]);
  });

  it('ignores other pull requests, unknown statuses, forks and other authors', () => {
    const prs = [
      pr(1, 'feat/login'),
      pr(2, 'decisions/d-019-deleted-abc'),
      pr(3, 'decisions/d-019-withdrawn-abc', bot, 'someone/madlan'),
      pr(4, 'decisions/d-019-withdrawn-abc', 'someone'),
      pr(5, 'decisions/notes'),
    ];
    expect(find(prs)).toEqual([]);
    expect(find(prs, null).map((p) => p.number)).toEqual([4]); // no App configured: the owner's own PRs count
  });

  it('lists the newest pull request first', () => {
    expect(find([pr(7, 'decisions/d-002-closed-a1'), pr(12, 'decisions/d-002-open-b2')]).map((p) => p.number)).toEqual([12, 7]);
  });
});
