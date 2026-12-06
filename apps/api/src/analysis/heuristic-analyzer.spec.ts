import { parseDecision } from '../decisions/decision-parser.js';
import { analyzeHeuristically } from './heuristic-analyzer.js';

const mk = (id: string, title: string, status: string, body: string, extra = '') =>
  parseDecision(`docs/decisions/${id}-x.md`, `---\nid: "${id}"\ntitle: "${title}"\nstatus: "${status}"\ndate: "2026-11-01"\n${extra}---\n${body}`);

describe('analyzeHeuristically', () => {
  it('flags an active contradiction on the same topic', () => {
    const a = mk('D-001', 'Database: use Postgres for storage', 'Decided', 'Context: we need storage because of joins. Rejected: mongo.');
    const b = mk('D-002', 'Database storage: no postgres, use DynamoDB', 'Decided', 'We use no postgres for storage.');
    const r = analyzeHeuristically(a, [a, b]);
    expect(r.conflicts.find((c) => c.id === 'D-002')?.kind).toBe('contradiction');
  });

  it('flags a one-sided supersede link', () => {
    const a = mk('D-003', 'New thing replaces old thing', 'Decided', 'x', 'supersedes: ["D-004"]\n');
    const b = mk('D-004', 'Old thing', 'Superseded', 'y');
    const r = analyzeHeuristically(a, [a, b]);
    expect(r.conflicts[0]).toMatchObject({ id: 'D-004', kind: 'link' });
  });

  it('does not flag decisions linked by supersede as conflicts', () => {
    const a = mk('D-005', 'Use Postgres database storage', 'Decided', 'x', 'supersedes: ["D-006"]\n');
    const b = mk('D-006', 'Use Postgres database storage', 'Superseded', 'x', 'superseded_by: ["D-005"]\n');
    expect(analyzeHeuristically(a, [a, b]).conflicts).toHaveLength(0);
  });

  it('fails the practice check for committed secrets', () => {
    const a = mk('D-007', 'Keep config simple for now', 'Decided', 'We commit the .env to git for speed.');
    const p = analyzeHeuristically(a, [a]).practices.find((x) => x.practice === 'Modern engineering practice');
    expect(p?.verdict).toBe('fail');
  });
});
