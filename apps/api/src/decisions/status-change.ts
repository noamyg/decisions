/**
 * Pure text edits for a status change. Only the status is touched: the `status:` line in the decision's
 * front matter, and the leading status word in that decision's row of the generated DECISIONS.md index.
 * Everything else (line endings, note, ⚠ flag, body) is preserved byte for byte.
 */
export function setFrontMatterStatus(text: string, status: string): string {
  const fm = text.match(/^---(\r?\n)([\s\S]*?)\r?\n---/);
  if (!fm) throw new Error('Decision file has no front matter; cannot change its status safely');
  const start = fm[0].indexOf(fm[2]);
  const block = fm[2];
  if (!/^status:.*$/m.test(block)) throw new Error('Front matter has no status line');
  const updated = block.replace(/^status:[^\r\n]*/m, `status: ${JSON.stringify(status)}`);
  return text.slice(0, start) + updated + text.slice(start + block.length);
}

export function setIndexStatus(index: string, id: string, oldStatus: string, status: string): string | null {
  const lines = index.split('\n');
  const i = lines.findIndex((l) => l.startsWith(`| [${id}](`));
  if (i < 0) return null;
  // Split on unescaped pipes: | [id](...) | title | status |
  const cells = lines[i].split(/(?<!\\)\|/);
  const statusCell = cells.length - 2;
  const cell = cells[statusCell];
  const trimmed = cell.trimStart();
  if (!trimmed.startsWith(oldStatus)) return null;
  cells[statusCell] = cell.slice(0, cell.length - trimmed.length) + status + trimmed.slice(oldStatus.length);
  lines[i] = cells.join('|');
  return lines.join('\n');
}

export interface PendingStatusChange {
  id: string;
  to: string;
  url: string;
  number: number;
}

/** The fields of a GitHub pull request that say whether it is one of this app's status changes. */
export interface OpenPr {
  number: number;
  head: { ref: string; repo: { full_name: string } | null };
  user: { login: string } | null;
}

/** The branch of a status PR: `decisions/<id>-<status>-<stamp>`, as written by DecisionsService.changeStatus. */
export const statusBranch = (id: string, status: string, stamp: string) => `decisions/${id.toLowerCase()}-${status.toLowerCase()}-${stamp}`;
const STATUS_BRANCH = /^decisions\/(d-\d{2,})-([a-z]+)-[a-z0-9]+$/;

/**
 * Status changes that wait in open pull requests. GitHub is the only record: the decision and the target
 * status are read back from the branch name, so nothing is stored by this app.
 * A PR counts only when its branch lives in the repository itself (not a fork) and, when `author` is given,
 * when that account opened it.
 */
export function pendingStatusChanges(prs: OpenPr[], repo: string, statuses: readonly string[], author: string | null): PendingStatusChange[] {
  const out: PendingStatusChange[] = [];
  for (const pr of prs) {
    const m = pr.head.ref.match(STATUS_BRANCH);
    const to = m && statuses.find((s) => s.toLowerCase() === m[2]);
    if (!m || !to || !Number.isInteger(pr.number)) continue;
    if (pr.head.repo?.full_name.toLowerCase() !== repo.toLowerCase()) continue;
    if (author && pr.user?.login.toLowerCase() !== author.toLowerCase()) continue;
    out.push({ id: m[1].toUpperCase(), to, number: pr.number, url: `https://github.com/${repo}/pull/${pr.number}` });
  }
  return out.sort((a, b) => b.number - a.number);
}
