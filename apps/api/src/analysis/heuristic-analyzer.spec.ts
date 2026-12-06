import { parseDecision } from '../decisions/decision-parser.js';
import { checkHeuristically, findConflictsHeuristically } from './heuristic-analyzer.js';

const mk = (id: string, title: string, status: string, body: string, extra = '') =>
  parseDecision(`docs/decisions/${id}-x.md`, `---\nid: "${id}"\ntitle: "${title}"\nstatus: "${status}"\ndate: "2026-11-01"\n${extra}---\n${body}`);

describe('built-in rules', () => {
  it('flags an active contradiction on the same topic', () => {
    const a = mk('D-001', 'Database: use Postgres for storage', 'Decided', 'Context: we need storage because of joins. Rejected: mongo.');
    const b = mk('D-002', 'Database storage: no postgres, use DynamoDB', 'Decided', 'We use no postgres for storage.');
    const r = findConflictsHeuristically(a, [a, b]);
    expect(r.find((c) => c.id === 'D-002')?.kind).toBe('contradiction');
  });

  it('flags a one-sided supersede link', () => {
    const a = mk('D-003', 'New thing replaces old thing', 'Decided', 'x', 'supersedes: ["D-004"]\n');
    const b = mk('D-004', 'Old thing', 'Superseded', 'y');
    const r = findConflictsHeuristically(a, [a, b]);
    expect(r[0]).toMatchObject({ id: 'D-004', kind: 'link' });
  });

  it('does not flag decisions linked by supersede as conflicts', () => {
    const a = mk('D-005', 'Use Postgres database storage', 'Decided', 'x', 'supersedes: ["D-006"]\n');
    const b = mk('D-006', 'Use Postgres database storage', 'Superseded', 'x', 'superseded_by: ["D-005"]\n');
    expect(findConflictsHeuristically(a, [a, b])).toHaveLength(0);
  });

  it('fails the practice check for committed secrets', () => {
    const a = mk('D-007', 'Keep config simple for now', 'Decided', 'We commit the .env to git for speed.');
    const p = checkHeuristically(a, [a]).practices.find((x) => x.practice === 'Modern engineering practice');
    expect(p?.verdict).toBe('fail');
  });

  it('checks without conflicts: the score and summary come from the practice checks only (D-029)', () => {
    const a = mk('D-008', 'Database: use Postgres for storage', 'Decided', 'Context: we need storage because of joins. Rejected: mongo.');
    const b = mk('D-009', 'Database storage: no postgres, use DynamoDB', 'Decided', 'We use no postgres for storage.');
    const r = checkHeuristically(a, [a, b]);
    expect(r).not.toHaveProperty('conflicts');
    expect(r.summary).not.toMatch(/conflict/i);
    expect(r.score).toBeGreaterThan(0);
  });
});
