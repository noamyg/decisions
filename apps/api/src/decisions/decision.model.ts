import type { PendingStatusChange } from './status-change.js';

export const KNOWN_STATUSES = ['Decided', 'Proposed', 'Open', 'Superseded', 'Withdrawn', 'Closed'] as const;

export interface Decision {
  id: string;
  title: string;
  status: string;
  statusNote: string | null;
  date: string | null;
  stage: string | null;
  supersedes: string[];
  supersededBy: string[];
  briefConflict: boolean;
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

export type ScanResult =
  | { state: 'no-access'; repo: string; installUrl: string | null }
  | { state: 'empty'; repo: string; branch: string }
  | { state: 'ok'; repo: string; branch: string; sources: DecisionSource[]; decisions: Decision[]; pending: PendingStatusChange[]; scannedAt: string };
