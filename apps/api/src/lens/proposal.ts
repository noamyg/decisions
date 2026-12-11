/**
 * "Propose changes" (D-036): turns the changes a person asked for into the exact files of one commit.
 * Pure: the caller supplies the repository's current Markdown files. Everything here enforces D-034:
 * only `.md` paths, only what LENS.md lets people edit, and nothing else in the file changes.
 */
import type { Collection, FrontMatterMode, LensDeclaration } from './declaration.js';
import { classify, fileCore, readFields, resolve, resolveText, toText, truthy, type FieldValue } from './evaluate.js';

export class ProposalError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409 = 400,
  ) {
    super(message);
  }
}

export type Change =
  | { op: 'edit'; path: string; text: string; baseSha: string }
  | { op: 'create'; path: string; text: string }
  | { op: 'rename'; path: string; to: string; text?: string; baseSha: string }
  | { op: 'delete'; path: string; baseSha: string }
  /** Form values; `body`, when given, also replaces the text after the front matter (one change per file). */
  | { op: 'fields'; path: string; values: Record<string, unknown>; baseSha: string; body?: string };

/** The repository's Markdown files as they are now: path → blob SHA and text. */
export interface RepoFiles {
  sha: Map<string, string>;
  text: Map<string, string>;
  /** The keys of every item, per collection id: what a `refs` control may point at. */
  keys?: Map<string, Set<string>>;
}

export interface PlannedCommit {
  upserts: { path: string; content: string }[];
  deletes: string[];
  /** One line per change, for the PR body. */
  summary: string[];
}

const LIMITS = { changes: 50, text: 1024 * 1024, path: 300, value: 500, list: 50 } as const;
/** Control characters, built from code points so none live in the source. */
const UNSAFE = new RegExp(`[${String.fromCharCode(0)}-${String.fromCharCode(0x1f)}${String.fromCharCode(0x7f)}]`);

/** A repository path that is a Markdown file and nothing else: relative, normalised, no `..`, no `.git`. */
export function checkMdPath(path: unknown): string {
  if (typeof path !== 'string' || !path || path.length > LIMITS.path) throw new ProposalError('A path must be 1–300 characters');
  if (UNSAFE.test(path) || path.includes('\\')) throw new ProposalError(`Bad path: ${path}`);
  if (!/\.md$/i.test(path)) throw new ProposalError(`Lens changes Markdown files only (D-034): ${path}`, 403);
  const parts = path.split('/');
  if (parts.some((p) => p === '' || p === '.' || p === '..' || p.toLowerCase() === '.git')) throw new ProposalError(`Bad path: ${path}`);
  return path;
}

/** What LENS.md lets people change in a file: its text, its form fields, both or nothing. Undeclared files are read-only. */
export function editRights(decl: LensDeclaration | null, path: string): { text: boolean; form: boolean; collection: Collection | null } {
  const kind = decl ? classify(decl, path) : null;
  if (!decl || !kind) return { text: false, form: false, collection: null };
  if (kind.kind === 'document') return { text: kind.edit === 'text', form: false, collection: null };
  if (kind.kind === 'item') {
    const c = decl.collections.find((x) => x.id === kind.collection)!;
    return { text: c.edit.body === 'markdown', form: !!c.edit.form?.length, collection: c };
  }
  return { text: false, form: false, collection: null };
}

const frontMatterBlock = (text: string) => text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)?.[0] ?? '';

/** Builds the commit for a list of changes, or refuses the whole proposal with the first problem found. */
export function planProposal(decl: LensDeclaration | null, files: RepoFiles, changes: Change[]): PlannedCommit {
  if (!Array.isArray(changes) || changes.length === 0) throw new ProposalError('Nothing to propose');
  if (changes.length > LIMITS.changes) throw new ProposalError(`At most ${LIMITS.changes} changes in one proposal`);
  const out: PlannedCommit = { upserts: [], deletes: [], summary: [] };
  const touched = new Set<string>();
  const touch = (p: string) => {
    if (touched.has(p)) throw new ProposalError(`${p} appears in more than one change`);
    touched.add(p);
  };
  const current = (p: string, baseSha: unknown) => {
    const sha = files.sha.get(p);
    if (!sha) throw new ProposalError(`${p} does not exist`, 404);
    if (baseSha !== sha) throw new ProposalError(`${p} changed since it was opened; reload it and try again`, 409);
    return files.text.get(p) ?? '';
  };
  const text = (t: unknown) => {
    if (typeof t !== 'string') throw new ProposalError('Text must be a string');
    if (t.length > LIMITS.text) throw new ProposalError('A file may be at most 1 MiB');
    return t;
  };
  const mayWriteText = (p: string, action: string) => {
    if (!editRights(decl, p).text) throw new ProposalError(`LENS.md does not let people ${action} ${p}`, 403);
  };

  for (const ch of changes) {
    const path = checkMdPath(ch?.path);
    switch (ch.op) {
      case 'edit': {
        touch(path);
        mayWriteText(path, 'edit');
        const before = current(path, ch.baseSha);
        const after = text(ch.text);
        if (after === before) throw new ProposalError(`${path} is unchanged`);
        // An item's front matter changes only through its form, so locks and vocabularies hold (D-036).
        if (editRights(decl, path).collection && frontMatterBlock(after) !== frontMatterBlock(before))
          throw new ProposalError(`Change ${path}'s fields with the form, not in the text`);
        out.upserts.push({ path, content: after });
        out.summary.push(`Edit ${path}`);
        break;
      }
      case 'create': {
        touch(path);
        if (files.sha.has(path)) throw new ProposalError(`${path} already exists`, 409);
        mayWriteText(path, 'create');
        out.upserts.push({ path, content: text(ch.text) });
        out.summary.push(`Create ${path}`);
        break;
      }
      case 'delete': {
        touch(path);
        mayWriteText(path, 'delete');
        current(path, ch.baseSha);
        out.deletes.push(path);
        out.summary.push(`Delete ${path}`);
        break;
      }
      case 'rename': {
        const to = checkMdPath(ch.to);
        touch(path);
        touch(to);
        mayWriteText(path, 'move');
        mayWriteText(to, 'create');
        if (files.sha.has(to)) throw new ProposalError(`${to} already exists`, 409);
        const before = current(path, ch.baseSha);
        out.deletes.push(path);
        out.upserts.push({ path: to, content: ch.text === undefined ? before : text(ch.text) });
        out.summary.push(`Rename ${path} → ${to}`);
        break;
      }
      case 'fields': {
        touch(path);
        const rights = editRights(decl, path);
        if (!rights.form || !rights.collection || !decl) throw new ProposalError(`LENS.md declares no form for ${path}`, 403);
        const before = current(path, ch.baseSha);
        const { content, index } = applyFields(decl, rights.collection, path, before, ch.values, files);
        let next = content;
        if (ch.body !== undefined) {
          mayWriteText(path, 'edit');
          next = frontMatterBlock(content) + text(ch.body);
        }
        out.upserts.push({ path, content: next });
        out.summary.push(`Change ${Object.keys(ch.values ?? {}).join(', ')}${ch.body !== undefined ? ' and the text' : ''} of ${path}`);
        if (index) {
          touch(index.path);
          out.upserts.push(index);
          out.summary.push(`Update its row in ${index.path}`);
        }
        break;
      }
      default:
        throw new ProposalError(`Unknown change: ${(ch as { op?: unknown }).op as string}`);
    }
  }
  return out;
}

/** Applies form values to an item's front matter, and to its row in the declared index (LENS_FORMAT §3.1). */
export function applyFields(
  decl: LensDeclaration,
  c: Collection,
  path: string,
  text: string,
  values: Record<string, unknown>,
  files: RepoFiles,
): { content: string; index: { path: string; content: string } | null } {
  if (!values || typeof values !== 'object' || Array.isArray(values) || !Object.keys(values).length) throw new ProposalError('No field values');
  const { fields } = readFields(decl, c, path, text);
  const ctx = { doc: fields, file: fileCore(path), project: { ...decl.project } };
  let content = text;
  const changed: { field: string; before: FieldValue; after: string | string[] }[] = [];
  for (const [field, raw] of Object.entries(values)) {
    const form = c.edit.form?.find((f) => f.field === field);
    const decl_ = c.fields[field];
    if (!form || !decl_) throw new ProposalError(`${field} is not in this form`, 403);
    if (decl_.from !== 'frontMatter' || !decl_.key) throw new ProposalError(`${field} is not stored in front matter`, 403);
    if (form.lockedWhen && truthy(resolve(form.lockedWhen, ctx)))
      throw new ProposalError(`${field} is locked while ${form.lockedWhen} is set (${toText(resolve(form.lockedWhen, ctx))})`, 409);
    const value = form.control === 'refs' ? checkRefs(files.keys?.get(c.id), toText(fields[c.key]), field, raw) : checkValue(decl, form.control, decl_.vocabulary, field, raw);
    if (toText(fields[field]) === toText(value)) continue;
    content = setFrontMatterField(content, c.frontMatter, decl_.key, value);
    changed.push({ field, before: fields[field], after: value });
  }
  if (!changed.length) throw new ProposalError('Nothing changed');

  let index: { path: string; content: string } | null = null;
  if (c.index && files.text.has(c.index.path)) {
    const row = resolveText(c.index.row, ctx);
    let idx = files.text.get(c.index.path)!;
    for (const [column, field] of Object.entries(c.index.columns)) {
      const ch = changed.find((x) => x.field === field);
      if (!ch || !row) continue;
      const after = c.fields[field].vocabulary ? vocabLabel(decl, c.fields[field].vocabulary!, ch.after as string) : toText(ch.after);
      const next = setIndexCell(idx, row, column, toText(ch.before), after);
      if (next !== null) idx = next;
    }
    if (idx !== files.text.get(c.index.path)) index = { path: c.index.path, content: idx };
  }
  return { content, index };
}

const vocabLabel = (decl: LensDeclaration, vocabulary: string, name: string) => decl.vocabularies[vocabulary]?.[name]?.label ?? name;

/** A `refs` control: keys of other items in the same collection, each once. */
function checkRefs(keys: Set<string> | undefined, self: string, field: string, raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length > LIMITS.list || raw.some((x) => typeof x !== 'string' || !x || x.length > 100 || UNSAFE.test(x)))
    throw new ProposalError(`${field} must be a list of up to ${LIMITS.list} items`);
  const list = raw as string[];
  const bad = list.find((k) => !keys?.has(k) || k === self);
  if (bad !== undefined) throw new ProposalError(`${field} can only point at another item of this collection, not ${bad}`);
  if (new Set(list).size !== list.length) throw new ProposalError(`${field} lists an item twice`);
  return list;
}

function checkValue(decl: LensDeclaration, control: string, vocabulary: string | undefined, field: string, raw: unknown): string | string[] {
  if (control === 'list') {
    if (!Array.isArray(raw) || raw.length > LIMITS.list || raw.some((x) => typeof x !== 'string' || !x || x.length > 100 || UNSAFE.test(x)))
      throw new ProposalError(`${field} must be a list of up to ${LIMITS.list} short texts`);
    return raw as string[];
  }
  if (typeof raw !== 'string' || raw.length > LIMITS.value || UNSAFE.test(raw)) throw new ProposalError(`${field} must be one line of text`);
  if (control === 'select' && (!vocabulary || !Object.hasOwn(decl.vocabularies[vocabulary] ?? {}, raw)))
    throw new ProposalError(`${field} must be one of ${Object.keys(decl.vocabularies[vocabulary ?? ''] ?? {}).join(', ')}`);
  if (control === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new ProposalError(`${field} must be a date (YYYY-MM-DD)`);
  return raw;
}

/**
 * Sets one front-matter key and leaves every other byte alone. `json-lines` writes `key: <JSON>`;
 * `yaml-simple` writes plain scalars when they are safe and JSON-quoted ones otherwise.
 * A file without front matter gets a block; a missing key is added at the end of the block.
 */
export function setFrontMatterField(text: string, mode: FrontMatterMode, key: string, value: string | string[]): string {
  if (mode === 'none') throw new ProposalError('This collection has no front matter to change', 403);
  const line = `${key}: ${mode === 'json-lines' ? JSON.stringify(value) : yamlValue(value)}`;
  const m = text.match(/^---(\r?\n)([\s\S]*?)(\r?\n)---/);
  if (!m) {
    const nl = text.includes('\r\n') ? '\r\n' : '\n';
    return `---${nl}${line}${nl}---${nl}${text}`;
  }
  const block = m[2];
  const start = m[0].indexOf(block, 3);
  const keyLine = new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')}:[^\\r\\n]*`, 'm');
  const updated = keyLine.test(block) ? block.replace(keyLine, () => line) : `${block}${m[1]}${line}`;
  return text.slice(0, start) + updated + text.slice(start + block.length);
}

function yamlValue(v: string | string[]): string {
  if (Array.isArray(v)) return `[${v.map(yamlScalar).join(', ')}]`;
  return yamlScalar(v);
}
const yamlScalar = (s: string) => (/^\w[\w ./-]*$/.test(s) && !/^(true|false|null|~|\d[\d.e+-]*)$/i.test(s) ? s : JSON.stringify(s));

/**
 * In a Markdown table, finds the row whose first cell starts with `row` and, in the column headed `column`,
 * replaces `before` at the start of the cell with `after`, keeping what follows (a note, a flag).
 * Returns null when the row, the column or the old value is not there: the index is then left alone.
 */
export function setIndexCell(index: string, row: string, column: string, before: string, after: string): string | null {
  const lines = index.split('\n');
  const split = (l: string) => l.split(/(?<!\\)\|/);
  const header = lines.findIndex((l) => l.trimStart().startsWith('|') && split(l).some((c) => c.trim() === column));
  if (header < 0) return null;
  const col = split(lines[header]).findIndex((c) => c.trim() === column);
  for (let i = header + 2; i < lines.length && lines[i].trimStart().startsWith('|'); i++) {
    const cells = split(lines[i]);
    if (!cells[1]?.trim().startsWith(row)) continue;
    const cell = cells[col] ?? '';
    const trimmed = cell.trimStart();
    if (!before || !trimmed.startsWith(before)) return null;
    cells[col] = cell.slice(0, cell.length - trimmed.length) + after + trimmed.slice(before.length);
    lines[i] = cells.join('|');
    return lines.join('\n');
  }
  return null;
}
