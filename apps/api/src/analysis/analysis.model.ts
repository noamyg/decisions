export type Verdict = 'pass' | 'warn' | 'fail';

export interface ConflictFinding {
  id: string;
  title: string;
  status: string;
  kind: 'contradiction' | 'overlap' | 'link' | 'stale-reference';
  severity: 'high' | 'medium' | 'low';
  reason: string;
}

export interface PracticeFinding {
  practice: string;
  verdict: Verdict;
  note: string;
}

export interface Analysis {
  decisionId: string;
  engine: string;
  score: number;
  /** One or two plain sentences on what the decision does. */
  gist: string;
  /** Who wrote `gist`: 'ai', or 'rules' when the built-in rules picked it from the text. Never a model name (D-028). */
  gistBy: string;
  /** What the analysis found. */
  summary: string;
  conflicts: ConflictFinding[];
  practices: PracticeFinding[];
  generatedAt: string;
}
