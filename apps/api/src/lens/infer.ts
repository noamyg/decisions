import { isMarkdownAgentDoc } from './agent-files.js';
import type { Color } from './declaration.js';
import { matches, readFrontMatter } from './evaluate.js';

/**
 * Onboarding's first draft of a LENS.md declaration (M7, D-034). It is inferred from the repository's own files
 * and nothing else: Lens never assumes a layout (D-033). It looks for files of one kind (a folder of files whose
 * names share a numbered prefix, or the same file name in sibling folders), the front-matter keys they share, and
 * what those values look like. Every other Markdown file becomes a document. A person reviews it in the onboarding
 * pull request and may change anything.
 */

export interface InferInput {
  /** The repository's name and description, for `project`. */
  name: string;
  description?: string | null;
  /** Every Markdown file Lens shows, with its text. */
  files: { path: string; text: string }[];
}

export interface InferredCollection {
  id: string;
  label: string;
  match: string;
  count: number;
  fields: string[];
  index: string | null;
}

export interface Inference {
  /** The declaration, ready for the `json lens` block. */
  declaration: Record<string, unknown>;
  collections: InferredCollection[];
  documents: number;
}

/** Fewer files than this are not a kind of their own. */
const MIN_ITEMS = 3;
/** A key is a field when at least this share of the items have it. */
const SHARED = 0.6;
const MAX_FIELDS = 12;
const MAX_VOCAB = 12;
/** Colours for vocabulary values, most frequent value first. Token names only (LENS_FORMAT §2.2). */
const PALETTE: Color[] = ['mint', 'blue', 'sun', 'lilac', 'rose', 'tangerine', 'stone', 'stone-soft'];

const dirOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const nameOf = (p: string) => p.split('/').pop()!;
const stemOf = (p: string) => nameOf(p).replace(/\.md$/i, '');
const escapeGlob = (s: string) => s.replace(/[*?]/g, '');
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** a-z, digits and dashes, starting with a letter: a collection id. */
function slugId(s: string, taken: Set<string>): string {
  let base = s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+|-+$/g, '').slice(0, 30) || 'docs';
  if (!/^[a-z]/.test(base)) base = `docs-${base}`;
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  taken.add(id);
  return id;
}

/** A front-matter key as a field name: snake or kebab case becomes camelCase. */
export function fieldName(key: string): string | null {
  const parts = key.split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (!parts.length) return null;
  const name = parts.map((p, i) => (i ? p[0].toUpperCase() + p.slice(1) : p[0].toLowerCase() + p.slice(1))).join('');
  return /^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(name) ? name : null;
}

const humanize = (s: string) => {
  const t = s.replace(/^\.+/, '').replace(/[-_]+/g, ' ').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : s;
};
const singular = (s: string) => (/ies$/i.test(s) ? s.replace(/ies$/i, 'y') : /[^s]s$/i.test(s) ? s.slice(0, -1) : s);

/** The literal part of a name before its first run of digits, when it has one: "D-012-x" → "D-". */
function numberedPrefix(stem: string): string | null {
  const m = stem.match(/^([^\d]*)\d/);
  return m ? m[1] : null;
}

interface Group {
  label: string;
  match: string;
  files: { path: string; text: string }[];
  /** "D-" when names are numbered with that prefix; "" when they start with a number. */
  prefix: string | null;
}

/** Files of one kind: a numbered family in a folder, or the same file name in sibling folders. */
function findGroups(files: { path: string; text: string }[]): Group[] {
  const groups: Group[] = [];
  const taken = new Set<string>();

  // The same file name in sibling folders: skills/a/SKILL.md, skills/b/SKILL.md…
  const siblings = new Map<string, { path: string; text: string }[]>();
  for (const f of files) {
    const dir = dirOf(f.path);
    if (!dir) continue;
    const key = `${dirOf(dir)}\u0000${nameOf(f.path)}`;
    siblings.set(key, [...(siblings.get(key) ?? []), f]);
  }
  for (const [key, list] of siblings) {
    if (list.length < MIN_ITEMS) continue;
    const [parent, name] = key.split('\u0000');
    const match = `${parent ? `${parent}/` : ''}*/${name}`;
    groups.push({ label: humanize(parent ? nameOf(parent) : stemOf(name)), match, files: list, prefix: null });
    for (const f of list) taken.add(f.path);
  }

  // Numbered files in one folder: docs/decisions/D-001-x.md, D-002-y.md…
  const byDir = new Map<string, { path: string; text: string }[]>();
  for (const f of files) if (!taken.has(f.path)) byDir.set(dirOf(f.path), [...(byDir.get(dirOf(f.path)) ?? []), f]);
  for (const [dir, list] of byDir) {
    const counts = new Map<string, number>();
    for (const f of list) {
      const p = numberedPrefix(stemOf(f.path));
      if (p !== null) counts.set(p, (counts.get(p) ?? 0) + 1);
    }
    const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (!best || best[1] < MIN_ITEMS) continue;
    const prefix = best[0];
    const glob = `${dir ? `${dir}/` : ''}${escapeGlob(prefix)}*.md`;
    const members = list.filter((f) => numberedPrefix(stemOf(f.path)) === prefix && matches(glob, f.path));
    // A prefix of "" matches every file in the folder by glob, so only numbered names count as members.
    if (!prefix && members.length !== list.length) continue;
    groups.push({ label: humanize(dir ? nameOf(dir) : 'Numbered docs'), match: glob, files: members, prefix });
    for (const f of members) taken.add(f.path);
  }
  return groups;
}

type Kind = 'string' | 'date' | 'number' | 'bool' | 'list' | 'refs' | 'vocab';

interface FieldGuess {
  key: string;
  name: string;
  kind: Kind;
  values: unknown[];
  coverage: number;
}

const DATE = /^\d{4}-\d{2}-\d{2}/;

function guessKind(values: unknown[]): Kind {
  if (values.every((v) => Array.isArray(v))) return 'list';
  if (values.every((v) => typeof v === 'string' && DATE.test(v))) return 'date';
  if (values.every((v) => typeof v === 'number')) return 'number';
  if (values.every((v) => typeof v === 'boolean')) return 'bool';
  if (values.every((v) => typeof v === 'string' && v.length > 0 && v.length <= 40)) {
    const distinct = new Set(values as string[]).size;
    // One value repeated across many files is still a vocabulary (every item "Active" so far); a few files need two.
    if (values.length >= MIN_ITEMS && (distinct >= 2 || values.length >= 10) && distinct <= MAX_VOCAB && distinct <= Math.max(2, values.length / 2)) return 'vocab';
  }
  return 'string';
}

/** json-lines when every front-matter value is JSON, yaml-simple otherwise, none when most files have none. */
function frontMatterMode(texts: string[]): 'json-lines' | 'yaml-simple' | 'none' {
  const blocks = texts.map((t) => t.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1]).filter((b): b is string => b !== undefined);
  if (blocks.length < texts.length / 2) return 'none';
  const jsonish = blocks.every((b) =>
    b.split(/\r?\n/).filter((l) => /^[A-Za-z_][\w-]*\s*:/.test(l)).every((l) => {
      try {
        JSON.parse(l.slice(l.indexOf(':') + 1).trim());
        return true;
      } catch {
        return false;
      }
    }),
  );
  return jsonish ? 'json-lines' : 'yaml-simple';
}

/** The first markdown table in a file whose rows point at the items: the collection's index. */
function findIndex(files: { path: string; text: string }[], keys: Map<string, Record<string, unknown>>, fields: FieldGuess[], fieldOfKey: (f: FieldGuess) => string) {
  for (const f of files) {
    const lines = f.text.split(/\r?\n/).filter((l) => l.trim().startsWith('|'));
    if (lines.length < MIN_ITEMS) continue;
    const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    const header = cells(lines[0]);
    let bracket = 0;
    let plain = 0;
    const rows: { item: Record<string, unknown>; cells: string[] }[] = [];
    for (const l of lines.slice(1)) {
      const c = cells(l);
      for (const [key, item] of keys) {
        if (c[0]?.startsWith(`[${key}]`)) bracket++;
        else if (c[0]?.startsWith(key)) plain++;
        else continue;
        rows.push({ item, cells: c });
        break;
      }
    }
    if (rows.length < Math.max(MIN_ITEMS, keys.size * SHARED)) continue;
    const columns: Record<string, string> = {};
    header.forEach((h, i) => {
      if (!i || !h) return;
      for (const fg of fields) {
        if (fg.kind !== 'vocab' && fg.kind !== 'string' && fg.kind !== 'date') continue;
        const hits = rows.filter((r) => typeof r.item[fg.key] === 'string' && (r.cells[i] ?? '').startsWith(String(r.item[fg.key]))).length;
        if (hits >= rows.length * SHARED && !Object.values(columns).includes(fieldOfKey(fg))) {
          columns[h] = fieldOfKey(fg);
          break;
        }
      }
    });
    return { path: f.path, bracket: bracket >= plain, columns };
  }
  return null;
}

/** The declaration onboarding proposes for a repository. It always passes the LENS.md validator (tested). */
export function inferDeclaration(input: InferInput): Inference {
  const files = input.files.filter((f) => /\.md$/i.test(f.path) && f.path !== 'LENS.md');
  // Biggest kinds first: they lead the landing card.
  const groups = findGroups(files).sort((a, b) => b.files.length - a.files.length);
  const inGroup = new Set(groups.flatMap((g) => g.files.map((f) => f.path)));
  const ids = new Set<string>();
  const vocabularies: Record<string, Record<string, { color: Color }>> = {};
  const collections: Record<string, unknown>[] = [];
  const report: InferredCollection[] = [];
  const indexes = new Map<string, string>();
  const widgets: Record<string, unknown>[] = [];

  for (const g of groups) {
    const id = slugId(g.label, ids);
    const mode = frontMatterMode(g.files.map((f) => f.text));
    const data = g.files.map((f) => (mode === 'none' ? {} : readFrontMatter(f.text, mode).data));

    // Shared front-matter keys and what their values look like.
    const keyCounts = new Map<string, number>();
    for (const d of data) for (const k of Object.keys(d)) keyCounts.set(k, (keyCounts.get(k) ?? 0) + 1);
    const guesses: FieldGuess[] = [];
    const used = new Set<string>();
    for (const [key, n] of [...keyCounts.entries()].sort((a, b) => b[1] - a[1])) {
      if (n < g.files.length * SHARED || guesses.length >= MAX_FIELDS) continue;
      const name = fieldName(key);
      if (!name || used.has(name)) continue;
      const values = data.map((d) => d[key]).filter((v) => v !== null && v !== undefined && v !== '');
      if (!values.length) continue;
      used.add(name);
      guesses.push({ key, name, kind: guessKind(values), values, coverage: n / g.files.length });
    }

    // The key: a short, unique value every item has, else the numbered part of the file name.
    const unique = guesses.find((fg) => fg.kind === 'string' && fg.coverage >= 0.9 && new Set(fg.values as string[]).size === fg.values.length && (fg.values as string[]).every((v) => v.length <= 40 && !/\s/.test(v)));
    const pattern = g.prefix !== null ? `^(${escapeRe(g.prefix)}\\d+)` : null;
    const fields: Record<string, Record<string, unknown>> = {};
    let keyField: string;
    if (unique) keyField = unique.name;
    else if (pattern) {
      keyField = used.has('id') ? 'ref' : 'id';
      fields[keyField] = { from: 'fileName', pattern };
    } else {
      keyField = used.has('name') ? 'fileName' : 'name';
      fields[keyField] = { from: 'fileName', pattern: '^(.+)\\.md$' };
    }

    const keyValues = new Map<string, Record<string, unknown>>();
    g.files.forEach((f, i) => {
      const k = unique ? data[i][unique.key] : pattern ? stemOf(f.path).match(new RegExp(pattern))?.[1] : stemOf(f.path);
      if (typeof k === 'string' && k) keyValues.set(k, data[i]);
    });

    for (const fg of guesses) {
      const f: Record<string, unknown> = { from: 'frontMatter', key: fg.key };
      const flat = fg.kind === 'list' ? (fg.values as unknown[][]).flat() : [];
      // A list that points at other items (80% or more of its values are item keys) is a reference.
      if (flat.length && flat.filter((v) => keyValues.has(String(v))).length >= flat.length * 0.8) fg.kind = 'refs';
      if (fg.kind === 'date' || fg.kind === 'number' || fg.kind === 'bool' || fg.kind === 'list' || fg.kind === 'refs') f.type = fg.kind;
      if (fg.kind === 'vocab') {
        const vocab = slugVocab(fg.name, vocabularies);
        const freq = new Map<string, number>();
        for (const v of fg.values as string[]) freq.set(v, (freq.get(v) ?? 0) + 1);
        vocabularies[vocab] = Object.fromEntries([...freq.entries()].sort((a, b) => b[1] - a[1]).map(([v], i) => [v, { color: PALETTE[i % PALETTE.length] }]));
        f.vocabulary = vocab;
      }
      if (fg.name === keyField && pattern) f.fallback = { from: 'fileName', pattern };
      fields[fg.name] = f;
    }

    // A title: the shared "title" key with the first heading as fallback, else the first heading.
    const titleGuess = guesses.find((fg) => fg.name.toLowerCase() === 'title' && fg.kind === 'string');
    let titleField = titleGuess?.name ?? null;
    if (titleGuess) fields[titleGuess.name].fallback = { from: 'heading' };
    else if (!fields['title']) {
      fields['title'] = { from: 'heading' };
      titleField = 'title';
    }

    const vocab = guesses.filter((fg) => fg.kind === 'vocab').sort((a, b) => b.coverage - a.coverage)[0];
    const date = guesses.find((fg) => fg.kind === 'date');
    const refs = guesses.filter((fg) => fg.kind === 'refs');
    const display: Record<string, unknown> = {
      // The key leads the title when it is a real identifier (a unique key or a numbered name), not just the file name.
      title: unique || pattern ? `{doc.${keyField}} — {doc.${titleField}}` : `{doc.${titleField}}`,
      sort: date ? { by: `doc.${date.name}`, order: 'desc' } : pattern ? { by: `doc.${keyField}`, order: 'desc' } : { by: `doc.${titleField}`, order: 'asc' },
    };
    if (date) display['subtitle'] = `{doc.${date.name}}`;
    if (vocab) display['badges'] = [{ text: `doc.${vocab.name}.name`, background: `doc.${vocab.name}.color` }];
    // Filter by a vocabulary, or by a list that has values; never by references.
    const filters = guesses.filter((fg) => fg.kind === 'vocab' || (fg.kind === 'list' && (fg.values as unknown[][]).flat().length > 0)).map((fg) => fg.name).slice(0, 4);
    if (filters.length) display['filters'] = filters;

    const collection: Record<string, unknown> = { id, label: g.label.slice(0, 60), item: singular(g.label.toLowerCase()).slice(0, 40), match: g.match, frontMatter: mode, fields, key: keyField, display };
    if (refs.length) collection['relations'] = refs.map((fg) => ({ field: fg.name, label: humanize(fg.key).slice(0, 40) }));

    const form = guesses
      .filter((fg) => fg.kind === 'vocab' || fg.kind === 'date' || fg.kind === 'list' || fg.kind === 'refs')
      .map((fg) => ({ field: fg.name, control: fg.kind === 'vocab' ? 'select' : fg.kind }));
    collection['edit'] = mode === 'none' || !form.length ? { body: 'markdown' } : { form, body: 'markdown' };

    const index = findIndex(
      files.filter((f) => !inGroup.has(f.path) && !indexes.has(f.path)),
      keyValues,
      guesses,
      (fg) => fg.name,
    );
    if (index) {
      collection['index'] = { path: index.path, row: index.bracket ? `[{doc.${keyField}}]` : `{doc.${keyField}}`, columns: index.columns };
      indexes.set(index.path, g.label);
    }
    collections.push(collection);
    report.push({ id, label: g.label, match: g.match, count: g.files.length, fields: Object.keys(fields), index: index?.path ?? null });

    if (vocab) widgets.push({ type: 'distribution', collection: id, by: vocab.name, label: g.label.slice(0, 40) });
    else widgets.push({ type: 'count', collection: id, label: g.label.slice(0, 40) });
    if (date && widgets.filter((w) => w['type'] === 'latest').length === 0)
      widgets.push({ type: 'latest', collection: id, by: `doc.${date.name}`, show: display['title'], label: `Latest ${singular(g.label.toLowerCase())}`.slice(0, 40) });
  }

  // Every other Markdown file is a document: indexes are generated (read-only), agent docs are instructions,
  // and a folder of four or more loose files becomes one entry.
  const rest = files.filter((f) => !inGroup.has(f.path));
  const documents: Record<string, unknown>[] = [];
  const byDir = new Map<string, { path: string; text: string }[]>();
  for (const f of rest) {
    if (indexes.has(f.path)) documents.push({ match: f.path, label: `${indexes.get(f.path)} index`.slice(0, 60), role: 'index', edit: 'none' });
    else byDir.set(dirOf(f.path), [...(byDir.get(dirOf(f.path)) ?? []), f]);
  }
  const folders: Record<string, unknown>[] = [];
  const roles: string[] = [];
  for (const [dir, list] of byDir) {
    const loose = list.filter((f) => !isMarkdownAgentDoc(f.path));
    if (dir && loose.length >= 4) {
      folders.push({ match: `${escapeGlob(dir)}/*.md`, label: humanize(nameOf(dir)).slice(0, 60), role: roleOf(nameOf(dir)), edit: 'text' });
    }
    for (const f of list) {
      if (dir && loose.length >= 4 && !isMarkdownAgentDoc(f.path)) continue;
      const agent = isMarkdownAgentDoc(f.path);
      const heading = f.text.match(/^#\s+(.+)$/m)?.[1]?.trim();
      const role = agent ? 'instructions' : roleOf(stemOf(f.path));
      documents.push({ match: f.path, label: (heading && heading.length <= 60 ? heading : stemOf(f.path)).slice(0, 60), role, edit: 'text' });
      if (!dir && !roles.includes(role)) roles.push(role);
    }
  }
  documents.push(...folders);
  if (roles.length) widgets.push({ type: 'documents', label: 'Key docs', roles: roles.slice(0, 4) });

  const project: Record<string, unknown> = { name: input.name.slice(0, 80) || 'Project' };
  if (input.description?.trim()) project['summary'] = input.description.trim().slice(0, 300);
  const declaration: Record<string, unknown> = { lens: 1, project, ignore: ['**/node_modules/**'] };
  if (Object.keys(vocabularies).length) declaration['vocabularies'] = vocabularies;
  if (collections.length) declaration['collections'] = collections;
  if (documents.length) declaration['documents'] = documents.slice(0, 200);
  if (widgets.length) declaration['landing'] = { widgets: widgets.slice(0, 20) };
  return { declaration, collections: report, documents: Math.min(200, documents.length) };
}

/** A role word from a name: "SPEC" → "spec", "getting-started" → "getting-started". */
function roleOf(stem: string): string {
  return stem.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'doc';
}

function slugVocab(name: string, taken: Record<string, unknown>): string {
  let v = name;
  for (let n = 2; Object.hasOwn(taken, v); n++) v = `${name}${n}`;
  return v;
}

