/**
 * Evaluates a validated LENS.md declaration against a repository: which file is what, the project tree,
 * each item's fields, badges and title, and the landing widgets. Pure functions; nothing here assumes how
 * a repository keeps its docs (D-033). Expressions are dotted-path lookups, never code.
 */
import { COLORS, FALLBACK_COLOR, isPathLike, type Collection, type Color, type FieldDecl, type FieldSource, type FrontMatterMode, type LensDeclaration } from './declaration.js';

// ---------- globs ----------

const globCache = new Map<string, RegExp>();
/** `*` within one folder, `**` across folders, `?` one character. Everything else is literal. */
export function globToRegExp(glob: string): RegExp {
  let re = globCache.get(glob);
  if (re) return re;
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === '*' && glob[i + 1] === '*') {
      i++;
      if (glob[i + 1] === '/') {
        i++;
        out += '(?:.*/)?';
      } else out += '.*';
    } else if (ch === '*') out += '[^/]*';
    else if (ch === '?') out += '[^/]';
    else out += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  re = new RegExp(`^${out}$`);
  globCache.set(glob, re);
  return re;
}
export const matches = (glob: string, path: string) => path.length <= 1024 && globToRegExp(glob).test(path);

// ---------- classification and the tree ----------

export type FileKind = { kind: 'item'; collection: string } | { kind: 'document'; label?: string; role?: string; edit: 'text' | 'none' } | { kind: 'undeclared' };

/** What a Markdown file is, per the declaration. Collections win over documents; the first matching document wins. */
export function classify(decl: LensDeclaration, path: string): FileKind | null {
  if (decl.ignore.some((g) => matches(g, path))) return null;
  const c = decl.collections.find((col) => matches(col.match, path));
  if (c) return { kind: 'item', collection: c.id };
  const d = decl.documents.find((doc) => matches(doc.match, path));
  if (d) return { kind: 'document', label: d.label, role: d.role, edit: d.edit };
  return { kind: 'undeclared' };
}

export interface TreeFolder {
  type: 'folder';
  name: string;
  path: string;
  children: TreeNode[];
}
export type TreeFile = { type: 'file'; name: string; path: string } & FileKind;
export type TreeNode = TreeFolder | TreeFile;

/** The project tree of Markdown files: folders as directories, files classified. Without a declaration, every file is undeclared. */
export function buildTree(paths: string[], decl: LensDeclaration | null): TreeFolder {
  const root: TreeFolder = { type: 'folder', name: '', path: '', children: [] };
  for (const path of paths) {
    if (!path.toLowerCase().endsWith('.md')) continue;
    const kind = decl ? classify(decl, path) : { kind: 'undeclared' as const };
    if (!kind) continue;
    const parts = path.split('/');
    let folder = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts.slice(0, i + 1).join('/');
      let next = folder.children.find((n): n is TreeFolder => n.type === 'folder' && n.path === p);
      if (!next) folder.children.push((next = { type: 'folder', name: parts[i], path: p, children: [] }));
      folder = next;
    }
    folder.children.push({ type: 'file', name: parts[parts.length - 1], path, ...kind });
  }
  sortTree(root);
  return root;
}

function sortTree(f: TreeFolder) {
  f.children.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, 'en', { numeric: true }) : a.type === 'folder' ? -1 : 1));
  for (const c of f.children) if (c.type === 'folder') sortTree(c);
}

// ---------- fields ----------

export interface VocabValue {
  name: string;
  label: string;
  color: Color;
  hint: string | null;
}
export type FieldValue = string | number | boolean | string[] | VocabValue | null;

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/** Front matter as `key: value` lines. json-lines and yaml-simple share one tolerant reader: JSON first, then plain scalars and [a, b] lists. */
export function readFrontMatter(text: string, mode: FrontMatterMode): { data: Record<string, unknown>; body: string } {
  const m = mode === 'none' ? null : text.match(FRONT_MATTER);
  if (!m) return { data: {}, body: text };
  const data: Record<string, unknown> = Object.create(null);
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([\w-]+):\s?(.*)$/);
    if (kv) data[kv[1]] = scalar(kv[2]);
  }
  return { data, body: text.slice(m[0].length) };
}

function scalar(raw: string): unknown {
  const v = raw.trim();
  try {
    return JSON.parse(v);
  } catch {
    if (/^\[.*\]$/.test(v)) return v.slice(1, -1).split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
    if (v === 'true' || v === 'false') return v === 'true';
    if (v === '' || v === '~' || v === 'null') return null;
    return v.replace(/^['"]|['"]$/g, '');
  }
}

function fromSource(src: FieldSource, path: string, fm: Record<string, unknown>, body: string): unknown {
  if (src.from === 'frontMatter') return src.key && Object.hasOwn(fm, src.key) ? fm[src.key] : null;
  if (src.from === 'heading') return body.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? null;
  const name = (path.split('/').pop() ?? '').slice(0, 255);
  return src.pattern ? (name.match(new RegExp(src.pattern))?.[1] ?? null) : null;
}

const empty = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);

function coerce(v: unknown, f: FieldDecl, decl: LensDeclaration): FieldValue {
  if (empty(v)) return f.type === 'list' || f.type === 'refs' ? [] : null;
  switch (f.type) {
    case 'list':
    case 'refs':
      return (Array.isArray(v) ? v : [v]).map((x) => String(x)).slice(0, 200);
    case 'number': {
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    }
    case 'bool':
      return v === true || v === 'true';
    default: {
      const s = (typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500);
      return f.vocabulary ? vocabValue(decl, f.vocabulary, s) : s;
    }
  }
}

export function vocabValue(decl: LensDeclaration, vocabulary: string, name: string): VocabValue {
  const e = Object.hasOwn(decl.vocabularies[vocabulary] ?? {}, name) ? decl.vocabularies[vocabulary][name] : null;
  return { name, label: e?.label ?? name, color: e?.color ?? FALLBACK_COLOR, hint: e?.hint ?? null };
}

/** An item's declared fields, read from its file. */
export function readFields(decl: LensDeclaration, c: Collection, path: string, text: string): { fields: Record<string, FieldValue>; body: string } {
  const { data, body } = readFrontMatter(text, c.frontMatter);
  const fields: Record<string, FieldValue> = Object.create(null);
  for (const [name, f] of Object.entries(c.fields)) {
    let raw = fromSource(f, path, data, body);
    if (empty(raw) && f.fallback) raw = fromSource(f.fallback, path, data, body);
    fields[name] = coerce(raw, f, decl);
  }
  return { fields, body };
}

// ---------- expressions ----------

export interface ExprContext {
  doc?: Record<string, FieldValue>;
  file?: Record<string, unknown>;
  project?: Record<string, unknown>;
}

function lookup(ctx: ExprContext, path: string): unknown {
  let cur: unknown = ctx;
  for (const part of path.split('.')) {
    if (!cur || typeof cur !== 'object' || !Object.hasOwn(cur, part)) return null;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur ?? null;
}

const isVocab = (v: unknown): v is VocabValue => !!v && typeof v === 'object' && !Array.isArray(v) && 'color' in v && 'name' in v;

export function toText(v: unknown): string {
  if (v === null || v === undefined || v === false) return '';
  if (isVocab(v)) return v.label;
  if (Array.isArray(v)) return v.map(toText).join(', ');
  return typeof v === 'object' ? JSON.stringify(v) : String(v as string | number | boolean | bigint);
}

/** A whole path gives the value itself; a template gives text; anything else is literal text. */
export function resolve(expr: string, ctx: ExprContext): unknown {
  if (expr.includes('{')) return expr.replace(/\{([^{}]*)\}/g, (_, p: string) => toText(lookup(ctx, p.trim())));
  return isPathLike(expr) ? lookup(ctx, expr) : expr;
}
export const resolveText = (expr: string, ctx: ExprContext) => toText(resolve(expr, ctx));
export const truthy = (v: unknown) => !(v === null || v === false || v === '' || (Array.isArray(v) && v.length === 0));

// ---------- items, badges and widgets ----------

export interface ShownBadge {
  text: string;
  color: Color;
}
export interface Item {
  collection: string;
  path: string;
  key: string;
  title: string;
  subtitle: string | null;
  badges: ShownBadge[];
  fields: Record<string, FieldValue>;
}

function asColor(v: unknown): Color {
  const s = isVocab(v) ? v.color : toText(v);
  return COLORS.includes(s as Color) ? (s as Color) : FALLBACK_COLOR;
}

export function toItem(decl: LensDeclaration, c: Collection, path: string, text: string): Item {
  const { fields } = readFields(decl, c, path, text);
  const ctx: ExprContext = { doc: fields, file: fileCore(path), project: { ...decl.project } };
  const badges = (c.display.badges ?? [])
    .filter((b) => !b.when || truthy(resolve(b.when, ctx)))
    .map((b) => ({ text: resolveText(b.text, ctx), color: b.background ? asColor(resolve(b.background, ctx)) : FALLBACK_COLOR }))
    .filter((b) => b.text);
  return {
    collection: c.id,
    path,
    key: toText(fields[c.key]) || path,
    title: resolveText(c.display.title, ctx) || path.split('/').pop()!,
    subtitle: c.display.subtitle ? resolveText(c.display.subtitle, ctx) || null : null,
    badges,
    fields,
  };
}

/** The always-available file fields (LENS_FORMAT §4) that need no content. */
export function fileCore(path: string, size?: number): Record<string, unknown> {
  const name = path.split('/').pop() ?? path;
  const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
  return { path, name, dir, ext: name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '', size: size ?? null };
}

export function sortItems(c: Collection, items: Item[]): Item[] {
  const sort = c.display.sort;
  if (!sort) return items;
  const key = (i: Item) => resolveText(sort.by, { doc: i.fields, file: fileCore(i.path) });
  const dir = sort.order === 'desc' ? -1 : 1;
  return [...items].sort((a, b) => dir * key(a).localeCompare(key(b), 'en', { numeric: true }));
}

export type WidgetResult =
  | { type: 'distribution'; label: string; total: number; segments: { name: string; label: string; color: Color; hint: string | null; count: number }[] }
  | { type: 'count'; label: string; count: number }
  | { type: 'latest'; label: string; text: string | null; path: string | null }
  | { type: 'documents'; label: string; documents: { path: string; label: string; role: string | null }[] };

/** The landing card's widgets. Distribution segments follow the vocabulary's order; unknown values come last. */
export function evaluateWidgets(decl: LensDeclaration, items: Item[], paths: string[]): WidgetResult[] {
  return decl.landing.widgets.map((w): WidgetResult => {
    if (w.type === 'documents') {
      const documents = paths.flatMap((path) => {
        const k = classify(decl, path);
        if (k?.kind !== 'document' || (w.roles && !w.roles.includes(k.role ?? ''))) return [];
        return [{ path, label: k.label ?? path.split('/').pop()!, role: k.role ?? null }];
      });
      if (w.roles) documents.sort((a, b) => w.roles!.indexOf(a.role ?? '') - w.roles!.indexOf(b.role ?? ''));
      return { type: 'documents', label: w.label, documents };
    }
    const of = items.filter((i) => i.collection === w.collection);
    if (w.type === 'count') return { type: 'count', label: w.label, count: of.length };
    if (w.type === 'latest') {
      const key = (i: Item) => resolveText(w.by, { doc: i.fields, file: fileCore(i.path) });
      // Ties (same date) go to the later item key, so the newest of a day wins whatever the file order.
      const cmp = (x: Item, y: Item) => key(x).localeCompare(key(y), 'en', { numeric: true }) || x.key.localeCompare(y.key, 'en', { numeric: true });
      const best = of.reduce<Item | null>((a, i) => (!a || cmp(i, a) > 0 ? i : a), null);
      return { type: 'latest', label: w.label, path: best?.path ?? null, text: best ? resolveText(w.show, { doc: best.fields, file: fileCore(best.path), project: { ...decl.project } }) : null };
    }
    const c = decl.collections.find((col) => col.id === w.collection)!;
    const vocab = c.fields[w.by].vocabulary!;
    const counts = new Map<string, number>();
    for (const i of of) {
      const v = i.fields[w.by];
      const name = isVocab(v) ? v.name : 'None';
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const order = Object.keys(decl.vocabularies[vocab]);
    const names = [...counts.keys()].sort((a, b) => (order.indexOf(a) + 1 || 1e9) - (order.indexOf(b) + 1 || 1e9));
    return { type: 'distribution', label: w.label, total: of.length, segments: names.map((n) => ({ ...vocabValue(decl, vocab, n), count: counts.get(n)! })) };
  });
}
