/**
 * A line diff for the preview before a pull request (D-036): what the person changed, and nothing else.
 * Longest common subsequence over lines, trimmed at both ends first so typical edits stay cheap.
 */
export interface DiffLine {
  kind: 'same' | 'add' | 'del' | 'gap';
  text: string;
  /** Line numbers in the old and new text (1-based), when the line exists there. */
  a?: number;
  b?: number;
}

/** Above this many changed lines on each side, the middle is shown as one replaced block instead of an LCS. */
const LCS_LIMIT = 2000;

export function diffLines(before: string, after: string, context = 3): DiffLine[] {
  const lines = (s: string) => (s === '' ? [] : s.replace(/\r\n/g, '\n').split('\n')); // an empty side is a new or deleted file
  const a = lines(before);
  const b = lines(after);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const full: DiffLine[] = [];
  for (let i = 0; i < start; i++) full.push({ kind: 'same', text: a[i], a: i + 1, b: i + 1 });
  full.push(...middle(a.slice(start, endA), b.slice(start, endB), start));
  for (let i = endA, j = endB; i < a.length; i++, j++) full.push({ kind: 'same', text: a[i], a: i + 1, b: j + 1 });
  return withContext(full, context);
}

function middle(a: string[], b: string[], offset: number): DiffLine[] {
  if (a.length > LCS_LIMIT || b.length > LCS_LIMIT) {
    return [...a.map((text, i) => ({ kind: 'del' as const, text, a: offset + i + 1 })), ...b.map((text, j) => ({ kind: 'add' as const, text, b: offset + j + 1 }))];
  }
  const n = a.length;
  const m = b.length;
  const lcs: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      out.push({ kind: 'same', text: a[i], a: offset + i + 1, b: offset + j + 1 });
      i++;
      j++;
    } else if (j < m && (i >= n || lcs[i][j + 1] > lcs[i + 1][j])) {
      // on a tie the removed line goes first, as in git
      out.push({ kind: 'add', text: b[j], b: offset + j + 1 });
      j++;
    } else {
      out.push({ kind: 'del', text: a[i], a: offset + i + 1 });
      i++;
    }
  }
  return out;
}

/** Keeps `context` unchanged lines around each change and folds the rest into one "gap" line. */
function withContext(lines: DiffLine[], context: number): DiffLine[] {
  const keep = new Uint8Array(lines.length);
  lines.forEach((l, i) => {
    if (l.kind === 'same') return;
    for (let k = Math.max(0, i - context); k <= Math.min(lines.length - 1, i + context); k++) keep[k] = 1;
  });
  const out: DiffLine[] = [];
  let skipped = 0;
  lines.forEach((l, i) => {
    if (keep[i]) {
      if (skipped) out.push({ kind: 'gap', text: `${skipped} unchanged line${skipped === 1 ? '' : 's'}` });
      skipped = 0;
      out.push(l);
    } else skipped++;
  });
  if (skipped && out.length) out.push({ kind: 'gap', text: `${skipped} unchanged line${skipped === 1 ? '' : 's'}` });
  return out;
}

/** Counts of added and removed lines. */
export function diffStats(lines: DiffLine[]): { add: number; del: number } {
  return { add: lines.filter((l) => l.kind === 'add').length, del: lines.filter((l) => l.kind === 'del').length };
}
