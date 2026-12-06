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
  /** What the checks found. */
  summary: string;
  practices: PracticeFinding[];
  generatedAt: string;
}

/** Conflicts with the rest of the log, found only when asked for (D-029). */
export interface Conflicts {
  decisionId: string;
  /** 'ai', or 'heuristic' for the built-in rules. Never a model name (D-028). */
  engine: string;
  conflicts: ConflictFinding[];
  generatedAt: string;
}
