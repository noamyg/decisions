import { gistOf } from './gist.js';
import type { Decision } from '../decisions/decision.model.js';
import type { Analysis, ConflictFinding, PracticeFinding } from './analysis.model.js';

const ACTIVE = new Set(['Decided', 'Proposed', 'Open']);
const STOP = new Set(
  'the a an and or of to in on for with by is are be as at it its this that from no not never only per via into than then use uses using we our all any can may must should will one two three new d'.split(' '),
);

const words = (s: string) =>
  s.toLowerCase().replace(/[`*_#>[\]()|]/g, ' ').split(/[^a-z0-9֐-׿-]+/).filter((w) => w.length > 2 && !STOP.has(w) && !/^d-\d+$/.test(w));

function jaccard(a: Set<string>, b: Set<string>): number {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter || 1);
}

/** Words the decision explicitly rules out: "no X", "never X", "not X", "instead of X", "rejected: X". */
function negated(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.toLowerCase().matchAll(/\b(?:no|never|not|without|instead of|rejected|drop|avoid)\s+([a-z0-9-]{3,})/g)) {
    if (!STOP.has(m[1])) out.add(m[1]);
  }
  return out;
}

const decisionSection = (body: string) => body.replace(/\*\*Rejected[\s\S]*?(?=\n\s*[-*]\s\*\*|\n#|$)/gi, '');

export function analyzeHeuristically(d: Decision, all: Decision[]): Analysis {
  const byId = new Map(all.map((x) => [x.id, x]));
  const conflicts: ConflictFinding[] = [];
  const me = new Set([...words(d.title), ...d.tags.map((t) => t.toLowerCase())]);
  const meBody = new Set(words(d.body).slice(0, 600));
  const myNeg = negated(decisionSection(d.body) + ' ' + d.title);
  const chain = new Set([...d.supersedes, ...d.supersededBy]);
  const referenced = new Set([...d.body.matchAll(/\bD-\d{2,}\b/g)].map((m) => m[0]));

  // Words common across this log's titles ("agent", "decision"…) say nothing about a clash.
  const df = new Map<string, number>();
  for (const o of all) for (const w of new Set(words(o.title))) df.set(w, (df.get(w) ?? 0) + 1);
  const distinctive = (w: string) => w.length >= 4 && (df.get(w) ?? 0) <= Math.max(2, all.length * 0.04);
  const myTitleNeg = negated(d.title);

  for (const o of all) {
    if (o.id === d.id) continue;
    const related = chain.has(o.id) || o.supersedes.includes(d.id) || o.supersededBy.includes(d.id);
    // Supersede links must be mutual.
    if (d.supersedes.includes(o.id) && !o.supersededBy.includes(d.id))
      conflicts.push({ ...pick(o), kind: 'link', severity: 'medium', reason: `${d.id} says it supersedes ${o.id}, but ${o.id} does not list ${d.id} in superseded_by.` });
    if (d.supersededBy.includes(o.id) && !o.supersedes.includes(d.id))
      conflicts.push({ ...pick(o), kind: 'link', severity: 'medium', reason: `${d.id} says it is superseded by ${o.id}, but ${o.id} does not list it in supersedes.` });
    if (related) continue;

    if (ACTIVE.has(d.status) && referenced.has(o.id) && (o.status === 'Superseded' || o.status === 'Withdrawn'))
      conflicts.push({ ...pick(o), kind: 'stale-reference', severity: 'low', reason: `Refers to ${o.id}, which is ${o.status.toLowerCase()}${o.supersededBy.length ? ` (by ${o.supersededBy.join(', ')})` : ''}. Check that the reference is still meant.` });

    if (!ACTIVE.has(o.status) || !ACTIVE.has(d.status)) continue;
    const other = new Set([...words(o.title), ...o.tags.map((t) => t.toLowerCase())]);
    const titleSim = jaccard(me, other);
    const bodySim = jaccard(meBody, new Set(words(o.body).slice(0, 600)));
    const theirNeg = negated(decisionSection(o.body) + ' ' + o.title);
    const otherTitle = new Set(words(o.title));
    const theirTitleNeg = negated(o.title);
    // A clash: one side rules out a distinctive term that the other side adopts in its title (and does not itself rule out).
    const clash = [...myNeg].filter((w) => distinctive(w) && otherTitle.has(w) && !theirTitleNeg.has(w))
      .concat([...theirNeg].filter((w) => distinctive(w) && words(d.title).includes(w) && !myTitleNeg.has(w)));
    if (clash.length && (titleSim > 0.12 || bodySim > 0.18)) {
      conflicts.push({ ...pick(o), kind: 'contradiction', severity: titleSim > 0.25 ? 'high' : 'medium', reason: `Both are active, and one rules out what the other adopts: ${[...new Set(clash)].slice(0, 4).map((w) => `“${w}”`).join(', ')}. Neither supersedes the other.` });
    } else if (titleSim >= 0.3 || bodySim >= 0.28) {
      const shared = [...me].filter((w) => other.has(w) && distinctive(w)).slice(0, 5);
      conflicts.push({ ...pick(o), kind: 'overlap', severity: titleSim >= 0.4 ? 'medium' : 'low', reason: `Same ground${shared.length ? ` (${shared.join(', ')})` : ''} and both active, with no supersede link. Confirm they agree, or link them.` });
    }
  }

  const practices = checkPractices(d, byId);
  const weights = { pass: 1, warn: 0.5, fail: 0 } as const;
  const practiceScore = practices.reduce((s, p) => s + weights[p.verdict], 0) / practices.length;
  const penalty = conflicts.reduce((s, c) => s + (c.severity === 'high' ? 0.2 : c.severity === 'medium' ? 0.08 : 0.03), 0);
  const score = Math.max(0, Math.round((practiceScore - penalty) * 100));
  const fails = practices.filter((p) => p.verdict === 'fail').length;
  const high = conflicts.filter((c) => c.severity === 'high').length;
  const summary =
    `${conflicts.length ? `${conflicts.length} possible conflict${conflicts.length > 1 ? 's' : ''}${high ? ` (${high} high)` : ''}` : 'No conflicts found'} with other decisions; ` +
    `${practices.length - fails}/${practices.length} practice checks without a failure.`;

  conflicts.sort((a, b) => rank(a.severity) - rank(b.severity));
  return { decisionId: d.id, engine: 'heuristic', score, gist: gistOf(d), gistBy: 'rules', summary, conflicts: conflicts.slice(0, 12), practices, generatedAt: new Date().toISOString() };
}

const rank = (s: string) => (s === 'high' ? 0 : s === 'medium' ? 1 : 2);
const pick = (o: Decision) => ({ id: o.id, title: o.title, status: o.status });

function checkPractices(d: Decision, byId: Map<string, Decision>): PracticeFinding[] {
  const b = d.body;
  const lower = b.toLowerCase();
  const out: PracticeFinding[] = [];
  const add = (practice: string, ok: boolean | 'warn', note: string) => out.push({ practice, verdict: ok === 'warn' ? 'warn' : ok ? 'pass' : 'fail', note });

  const hasContext = /context|because|problem|why|forced|background/i.test(b) || b.split('\n\n').length > 2;
  add('States the context', hasContext, hasContext ? 'Explains what forced the decision.' : 'Add two or three sentences on what forced this decision.');

  const titleIsDecision = d.title.split(/\s+/).length >= 4 && !/^(questions?|notes?|misc|todo)\b/i.test(d.title);
  add('Title states the decision', titleIsDecision ? true : 'warn', titleIsDecision ? 'The title reads as a decision, not a topic.' : 'Make the title the decision itself (“Use X for Y”), not a topic label.');

  const alts = /rejected|alternative|instead of|considered|vs\.?|over |rather than|option/i.test(b);
  add('Records rejected alternatives', alts ? true : 'warn', alts ? 'Alternatives and why they lost are recorded.' : 'List the options you rejected and why, so nobody re-litigates them.');

  const cons = /consequence|trade-?off|cost|downside|risk|ruled out|means that|impact/i.test(b);
  add('Names consequences and trade-offs', cons ? true : 'warn', cons ? 'Trade-offs are explicit.' : 'Say what this costs and what it rules out.');

  const dated = !!d.date && /^\d{4}-\d{2}-\d{2}$/.test(d.date);
  add('Dated', dated, dated ? `Dated ${d.date}.` : 'Add a YYYY-MM-DD date.');

  const age = d.date ? (Date.now() - Date.parse(d.date)) / 86_400_000 : 0;
  const pending = d.status === 'Proposed' || d.status === 'Open';
  add('Not left pending', !pending ? true : age > 30 ? false : 'warn', !pending ? `Status is ${d.status}.` : `${d.status} for ${Math.round(age)} days. Decide it, or withdraw it.`);

  const statusOk = !(d.supersededBy.length && d.status !== 'Superseded');
  add('Status matches its links', statusOk, statusOk ? 'Status is consistent with supersede links.' : `Has superseded_by ${d.supersededBy.join(', ')} but status is ${d.status}.`);

  const brokenRefs = [...new Set([...b.matchAll(/\bD-\d{3,}\b/g)].map((m) => m[0]))].filter((r) => r !== d.id && !byId.has(r));
  add('References resolve', brokenRefs.length === 0, brokenRefs.length ? `Points to ${brokenRefs.join(', ')}, which are not in this log.` : 'Every referenced decision exists.');

  const len = b.length;
  add('Focused and readable', len < 200 ? 'warn' : len > 9000 ? 'warn' : true, len < 200 ? 'Very short. Is the reasoning recorded somewhere?' : len > 9000 ? 'Long. Consider splitting it into smaller decisions.' : 'A reasonable length for one decision.');

  // Modern engineering practice signals in the content itself.
  const smells: [RegExp, string][] = [
    [/hard-?cod(e|ed)\s+(secret|key|password|token|credential)/i, 'Hard-coded credentials. Keep secrets in a secret store or a git-ignored env file.'],
    [/(commit|check in|store)\w*\s+(the\s+)?(\.env|secret|api key|password)s?\s+(in|to)\s+(git|the repo)/i, 'Secrets committed to git.'],
    [/\b(skip|no|without)\s+(unit\s+)?tests?\b/i, 'Ships without tests. Keep at least a smoke or regression test.'],
    [/\bpush(ing)?\s+(directly\s+)?to\s+main\b(?![^.]*\bnot\b)/i, 'Pushes directly to main. Prefer short-lived branches and pull requests.'],
    [/\b(md5|sha-?1)\b.*\bpassword/i, 'Weak password hashing. Use argon2, bcrypt or scrypt.'],
    [/\bmanual(ly)?\s+deploy/i, 'Manual deploys. Automate them through CI/CD.'],
    [/\bno\s+(logging|monitoring|observability|alerts?)\b/i, 'No observability. Add logs, metrics and alerts for failures.'],
    [/\bdisable\w*\s+(ssl|tls|https|cors|csrf|auth)/i, 'Turns off a security control.'],
  ];
  const hits = smells.filter(([re]) => re.test(b)).map(([, note]) => note);
  add('Modern engineering practice', hits.length === 0, hits.length ? hits.join(' ') : 'No anti-patterns found (secrets, tests, trunk safety, hashing, deploys, observability, security controls).');

  const sec = /secur|auth|secret|token|permission|privacy|pii|encrypt/i.test(lower);
  const reversible = /revers|rollback|roll back|phase|later|for now|revisit|until/i.test(lower);
  add('Reversibility is considered', reversible ? true : 'warn', reversible ? 'Says when or how it can be revisited.' : 'Say whether this is a one-way or a two-way door, and when to revisit it.');
  if (sec) add('Security is addressed', true, 'Touches security or privacy explicitly.');

  return out;
}
