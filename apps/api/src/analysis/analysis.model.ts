import type { ShownBadge } from '../lens/evaluate.js';

export type Verdict = 'pass' | 'warn' | 'fail';

/**
 * One Markdown document as Analyze sees it. Built from the file and LENS.md only: Lens never assumes how a
 * repository writes its docs (D-033), so nothing here names a layout, a status or an ID format.
 */
export interface AnalysedDoc {
  path: string;
  /** The item's key when a collection declares it, else null. */
  key: string | null;
  title: string;
  /** What LENS.md calls it: the collection's item word ("decision"), a document label or role, or "document". */
  kind: string;
  /** Declared fields as `name: value` lines, for the model's context. Empty for documents. */
  facts: string[];
  /** The text without front matter. */
  body: string;
  badges: ShownBadge[];
  /** Keys this item points at through a declared `refs` field (relations). */
  refs: string[];
}

export interface PracticeFinding {
  practice: string;
  verdict: Verdict;
  note: string;
}

export interface Analysis {
  path: string;
  engine: string;
  score: number;
  /** One or two plain sentences on what the document says. */
  gist: string;
  /** Who wrote `gist`: 'ai', or 'rules' when the built-in rules picked it from the text. Never a model name (D-028). */
  gistBy: string;
  /** What the checks found. */
  summary: string;
  practices: PracticeFinding[];
  generatedAt: string;
}

export interface ConflictFinding {
  path: string;
  key: string | null;
  title: string;
  badges: ShownBadge[];
  kind: 'contradiction' | 'overlap';
  severity: 'high' | 'medium' | 'low';
  reason: string;
}

/** Conflicts with the other items of the same collection, found only when asked for (D-029). */
export interface Conflicts {
  path: string;
  /** 'ai', or 'heuristic' for the built-in rules. Never a model name (D-028). */
  engine: string;
  conflicts: ConflictFinding[];
  generatedAt: string;
}
