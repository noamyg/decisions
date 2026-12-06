export const STATUSES = ['Decided', 'Proposed', 'Open', 'Superseded', 'Withdrawn', 'Closed'] as const;
export type Status = (typeof STATUSES)[number];

export interface Decision {
  id: string;
  title: string;
  status: string;
  statusNote: string | null;
  date: string | null;
  supersedes: string[];
  supersededBy: string[];
  tags: string[];
  body: string;
  file: string;
  path: string;
  url: string;
}

export interface DecisionSource {
  dir: string;
  indexPath: string | null;
  count: number;
}

/** A status change waiting in an open pull request. Read from GitHub on every scan, never stored. */
export interface PendingStatusChange {
  id: string;
  to: string;
  url: string;
  number: number;
}

export type ScanResult =
  | { state: 'no-access'; repo: string; installUrl: string | null }
  | { state: 'empty'; repo: string; branch: string }
  | { state: 'ok'; repo: string; branch: string; sources: DecisionSource[]; decisions: Decision[]; pending?: PendingStatusChange[]; scannedAt: string };

export interface RepoSummary {
  owner: string;
  name: string;
  fullName: string;
  private: boolean;
  description: string | null;
  language: string | null;
  pushedAt: string;
  url: string;
  archived: boolean;
  fork: boolean;
  appAccess: boolean;
}

export interface RepoOwner {
  login: string;
  type: 'user' | 'org';
  avatarUrl: string;
}

export interface RepoList {
  owners: RepoOwner[];
  appConfigured: boolean;
  installUrl: string | null;
  repos: RepoSummary[];
}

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
  verdict: 'pass' | 'warn' | 'fail';
  note: string;
}

export interface Analysis {
  decisionId: string;
  engine: string;
  score: number;
  /** One or two plain sentences on what the decision does. */
  gist: string;
  /** 'ai', or 'rules' when the built-in rules picked the sentence. The model is never named (D-028). */
  gistBy: string;
  summary: string;
  practices: PracticeFinding[];
  generatedAt: string;
}

/** Conflicts with the rest of the log, fetched only when the user asks (D-029). */
export interface Conflicts {
  decisionId: string;
  /** 'ai', or 'heuristic' for the built-in rules. */
  engine: string;
  conflicts: ConflictFinding[];
  generatedAt: string;
}

export interface StatusPr {
  url: string;
  number: number;
  branch: string;
  files: string[];
  asApp: boolean;
}
