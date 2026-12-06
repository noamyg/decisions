import { Decision } from './models';
import { highlight, parseQuery, searchDecisions, toId } from './decision-search';

const mk = (id: string, title: string, body = '', tags: string[] = [], status = 'Decided'): Decision => ({
  id, title, body, tags, status, statusNote: null, date: '2026-12-01', stage: null, supersedes: [], supersededBy: [], briefConflict: false, file: `${id}-x.md`, path: `docs/decisions/${id}-x.md`, url: '',
});

const log = [
  mk('D-096', 'A place-name agent asks when one stored candidate fits', 'The agent is asked only when exactly one candidate fits.', ['agent', 'places']),
  mk('D-100', 'Approval stores the source spelling', 'Supersedes part of D-111 discussion. The operator approves.', ['places']),
  mk('D-110', 'Daily sweep runs once a day', 'Nothing about intake.', ['sweep']),
  mk('D-111', 'No AI in intake: code applies the one stored place that fits a spelling', 'Why: the place-name agent was asked only when one stored candidate fit.', ['agent', 'places', 'intake']),
  mk('D-112', 'Intake stays deterministic', 'After D-111, intake uses code only. No artificial intelligence.', ['intake']),
];
const ids = (q: string) => searchDecisions(log, q).hits.map((h) => h.decision.id);

describe('decision search', () => {
  it('an ID query returns exactly that decision, with mentions counted apart', () => {
    for (const q of ['D-111', 'd111', '111', ' D-111 ']) expect(ids(q)).toEqual(['D-111']);
    const r = searchDecisions(log, 'D-111');
    expect(r.idQuery).toBe(true);
    expect(r.mentions.map((h) => h.decision.id)).toEqual(['D-112', 'D-100']);
  });

  it('short IDs are zero-padded', () => {
    expect(toId('d-7')).toBe('D-007');
    expect(toId('intake')).toBeNull();
  });

  it('matches every word in any order, not as one phrase ("AI intake" finds "No AI in intake")', () => {
    expect(ids('AI intake')[0]).toBe('D-111');
    expect(ids('intake ai')[0]).toBe('D-111');
  });

  it('ranks a title match above a body-only match', () => {
    const r = ids('intake');
    expect(r.slice(0, 2).sort()).toEqual(['D-111', 'D-112']); // both titles say intake
    expect(r[2]).toBe('D-110'); // body only
  });

  it('matches word prefixes and tolerates one typo in titles', () => {
    expect(ids('intak')).toContain('D-111');
    expect(ids('spleling')).toContain('D-111');
    expect(ids('xyzzy')).toEqual([]);
  });

  it('quoted phrases must appear as written', () => {
    expect(ids('"stored candidate"')).toEqual(['D-096', 'D-111']); // title phrase first, then a body phrase
    expect(ids('"candidate stored"')).toEqual([]);
  });

  it('ignores very common words when others are present, and case and accents always', () => {
    expect(parseQuery('the Intake of Café').terms).toEqual(['intake', 'cafe']);
    expect(parseQuery('the').terms).toEqual(['the']);
  });

  it('an ID mixed with words narrows to decisions that are, or mention, that ID', () => {
    expect(ids('D-111 intake')).toEqual(['D-111', 'D-112']);
  });

  it('gives a snippet when only the body matched', () => {
    const hit = searchDecisions(log, 'artificial').hits[0];
    expect(hit.decision.id).toBe('D-112');
    expect(hit.snippet).toContain('artificial intelligence');
  });

  it('highlights matched word prefixes without changing the text', () => {
    const parts = highlight('No AI in intake', ['ai', 'intak']);
    expect(parts.map((p) => p.text).join('')).toBe('No AI in intake');
    expect(parts.filter((p) => p.hit).map((p) => p.text)).toEqual(['AI', 'intak']);
  });
});
