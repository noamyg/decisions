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
