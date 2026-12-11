/**
 * The LENS.md declaration (docs/LENS_FORMAT.md): types, extraction from the Markdown file, and validation.
 * LENS.md is untrusted input (D-017): it is parsed with JSON.parse only, validated field by field, and size-,
 * count- and pattern-limited, so a hostile file can't run code or stall the API.
 */

export const COLORS = ['blue', 'mint', 'sun', 'lilac', 'rose', 'tangerine', 'stone', 'stone-soft'] as const;
export type Color = (typeof COLORS)[number];
export const FALLBACK_COLOR: Color = 'stone-soft';

export const LIMITS = { bytes: 64 * 1024, collections: 50, documents: 200, widgets: 20, glob: 200, pattern: 100 } as const;

export type FieldType = 'string' | 'date' | 'number' | 'bool' | 'list' | 'refs';
export type FrontMatterMode = 'json-lines' | 'yaml-simple' | 'none';

export interface FieldSource {
  from: 'frontMatter' | 'fileName' | 'heading';
  key?: string;
  pattern?: string;
}
export interface FieldDecl extends FieldSource {
  type?: FieldType;
  vocabulary?: string;
  fallback?: FieldSource;
}
export interface VocabEntry {
  color: Color;
  label?: string;
  hint?: string;
}
export interface Badge {
  text: string;
  background?: string;
  when?: string;
}
export interface FormField {
  field: string;
  control: 'select' | 'text' | 'date' | 'list' | 'refs';
  lockedWhen?: string;
}
export interface Collection {
  id: string;
  label: string;
  item?: string;
  match: string;
  frontMatter: FrontMatterMode;
  fields: Record<string, FieldDecl>;
  key: string;
  display: { title: string; subtitle?: string; badges?: Badge[]; sort?: { by: string; order: 'asc' | 'desc' }; filters?: string[] };
  relations?: { field: string; label: string }[];
  index?: { path: string; generatedBy?: string; row: string; columns: Record<string, string> };
  edit: { form?: FormField[]; body: 'markdown' | 'none' };
}
export interface DocumentDecl {
  match: string;
  label?: string;
  role?: string;
  edit: 'text' | 'none';
}
export type Widget =
  | { type: 'distribution'; collection: string; by: string; label: string }
  | { type: 'count'; collection: string; label: string }
  | { type: 'latest'; collection: string; by: string; show: string; label: string }
  | { type: 'documents'; label: string; roles?: string[] };

export interface LensDeclaration {
  lens: 1;
  project: { name: string; summary?: string };
  ignore: string[];
  vocabularies: Record<string, Record<string, VocabEntry>>;
  collections: Collection[];
  documents: DocumentDecl[];
  landing: { widgets: Widget[] };
}

export interface LensProblem {
  path: string;
  message: string;
}
export type LensParse = { ok: true; declaration: LensDeclaration } | { ok: false; problems: LensProblem[] };

const FENCE = /^```json lens[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/gm;
const ID = /^[a-z][a-z0-9-]{0,39}$/;
const FIELD = /^[A-Za-z_][A-Za-z0-9_]{0,39}$/;
/** A quantified group that itself contains a quantifier, e.g. (a+)+ or (a*b)*: the classic catastrophic-backtracking shape. */
const NESTED_QUANTIFIER = /\([^)]*[+*}][^)]*\)\s*[+*{]/;
const ROOTS = new Set(['doc', 'file', 'project']);

/** Reads LENS.md: exactly one ```json lens block, strict JSON, then validation. Never throws. */
export function parseLensMd(text: string): LensParse {
  if (text.length > LIMITS.bytes) return fail('', `LENS.md is larger than ${LIMITS.bytes / 1024} KiB`);
  const blocks = [...text.matchAll(FENCE)];
  if (blocks.length === 0) return fail('', 'No ```json lens block found');
  if (blocks.length > 1) return fail('', 'More than one ```json lens block');
  let json: unknown;
  try {
    json = JSON.parse(blocks[0][1]);
  } catch (e) {
    return fail('', `The json lens block is not valid JSON: ${(e as Error).message}`);
  }
  return validateDeclaration(json);
}

const fail = (path: string, message: string): LensParse => ({ ok: false, problems: [{ path, message }] });

/** Validates a parsed declaration and fills defaults. Collects every problem rather than stopping at the first. */
export function validateDeclaration(input: unknown): LensParse {
  const v = new Validator();
  const root = v.obj(input, '');
  if (!root) return { ok: false, problems: v.problems };
  if (root.lens !== 1) v.add('lens', 'must be 1 (the format version)');

  const project = v.obj(root.project, 'project');
  const name = v.str(project?.name, 'project.name', 1, 80) ?? '';
  const summary = v.optStr(project?.summary, 'project.summary', 300);

  const ignore = v.arr(root.ignore ?? [], 'ignore', 100).map((g, i) => v.glob(g, `ignore[${i}]`) ?? '');

  const vocabularies: LensDeclaration['vocabularies'] = {};
  const vocabs = v.obj(root.vocabularies ?? {}, 'vocabularies') ?? {};
  for (const [vn, entries] of Object.entries(vocabs)) {
    const p = `vocabularies.${vn}`;
    if (!FIELD.test(vn)) v.add(p, 'name must be a word');
    const out: Record<string, VocabEntry> = {};
    for (const [value, raw] of Object.entries(v.obj(entries, p) ?? {})) {
      const e = v.obj(raw, `${p}.${value}`);
      if (!e) continue;
      out[value] = { color: v.color(e.color, `${p}.${value}.color`), label: v.optStr(e.label, `${p}.${value}.label`, 40), hint: v.optStr(e.hint, `${p}.${value}.hint`, 120) };
    }
    vocabularies[vn] = out;
  }

  const collections = v.arr(root.collections ?? [], 'collections', LIMITS.collections).map((raw, i) => v.collection(raw, `collections[${i}]`, vocabularies));
  const ids = new Set<string>();
  collections.forEach((c, i) => {
    if (ids.has(c.id)) v.add(`collections[${i}].id`, `duplicate collection id "${c.id}"`);
    ids.add(c.id);
  });

  const documents = v.arr(root.documents ?? [], 'documents', LIMITS.documents).map((raw, i): DocumentDecl => {
    const p = `documents[${i}]`;
    const d = v.obj(raw, p) ?? {};
    return {
      match: v.glob(d.match, `${p}.match`) ?? '',
      label: v.optStr(d.label, `${p}.label`, 60),
      role: v.optStr(d.role, `${p}.role`, 30),
      edit: v.oneOf(d.edit ?? 'text', ['text', 'none'] as const, `${p}.edit`),
    };
  });

  const landing = v.obj(root.landing ?? { widgets: [] }, 'landing') ?? {};
  const byId = new Map(collections.map((c) => [c.id, c]));
  const widgets = v.arr(landing.widgets ?? [], 'landing.widgets', LIMITS.widgets).map((raw, i) => v.widget(raw, `landing.widgets[${i}]`, byId));

  if (v.problems.length) return { ok: false, problems: v.problems };
  return { ok: true, declaration: { lens: 1, project: { name, summary }, ignore, vocabularies, collections, documents, landing: { widgets } } };
}

type Obj = Record<string, unknown>;

class Validator {
  readonly problems: LensProblem[] = [];
  add(path: string, message: string) {
    if (this.problems.length < 100) this.problems.push({ path, message });
  }
  obj(x: unknown, path: string): Obj | null {
    if (x && typeof x === 'object' && !Array.isArray(x)) return x as Obj;
    this.add(path, 'must be an object');
    return null;
  }
  arr(x: unknown, path: string, max: number): unknown[] {
    if (!Array.isArray(x)) {
      this.add(path, 'must be a list');
      return [];
    }
    if (x.length > max) this.add(path, `at most ${max} entries`);
    return x.slice(0, max);
  }
  str(x: unknown, path: string, min = 1, max = 200): string | undefined {
    if (typeof x === 'string' && x.length >= min && x.length <= max) return x;
    this.add(path, `must be text of ${min}–${max} characters`);
    return undefined;
  }
  optStr(x: unknown, path: string, max: number): string | undefined {
    return x === undefined ? undefined : this.str(x, path, 1, max);
  }
  oneOf<T extends string>(x: unknown, options: readonly T[], path: string): T {
    if (options.includes(x as T)) return x as T;
    this.add(path, `must be one of ${options.join(', ')}`);
    return options[0];
  }
  color(x: unknown, path: string): Color {
    if (COLORS.includes(x as Color)) return x as Color;
    this.add(path, `must be a colour token: ${COLORS.join(', ')}`);
    return FALLBACK_COLOR;
  }
  glob(x: unknown, path: string): string | undefined {
    const g = this.str(x, path, 1, LIMITS.glob);
    if (g && (g.startsWith('/') || g.split('/').includes('..'))) this.add(path, 'must be relative to the repository root');
    return g;
  }
  pattern(x: unknown, path: string): string | undefined {
    const p = this.str(x, path, 1, LIMITS.pattern);
    if (!p) return undefined;
    if (NESTED_QUANTIFIER.test(p)) {
      this.add(path, 'nested quantifiers are not allowed');
      return undefined;
    }
    try {
      new RegExp(p);
    } catch {
      this.add(path, 'is not a valid regular expression');
      return undefined;
    }
    return p;
  }
  /** An expression: a whole path, a template with {path} parts, or literal text. Paths must name a known root and, under doc., a declared field. */
  expr(x: unknown, path: string, fields: Set<string> | null): string {
    const s = this.str(x, path, 1, 200) ?? '';
    const paths = s.includes('{') ? [...s.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1].trim()) : isPathLike(s) ? [s] : [];
    for (const p of paths) {
      const [root, first] = p.split('.');
      if (!ROOTS.has(root) || !/^[\w.-]+$/.test(p)) this.add(path, `"${p}" must start with doc., file. or project.`);
      else if (root === 'doc' && fields && first && !fields.has(first)) this.add(path, `doc.${first} is not a declared field`);
      else if (root === 'doc' && !fields) this.add(path, 'doc. is only available inside a collection');
    }
    return s;
  }
  source(x: unknown, path: string): FieldSource | null {
    const s = this.obj(x, path);
    if (!s) return null;
    const from = this.oneOf(s.from, ['frontMatter', 'fileName', 'heading'] as const, `${path}.from`);
    const out: FieldSource = { from };
    if (from === 'frontMatter') out.key = this.str(s.key, `${path}.key`, 1, 60);
    if (from === 'fileName') out.pattern = this.pattern(s.pattern, `${path}.pattern`);
    return out;
  }
  collection(raw: unknown, p: string, vocabs: LensDeclaration['vocabularies']): Collection {
    const c = this.obj(raw, p) ?? {};
    const id = typeof c.id === 'string' && ID.test(c.id) ? c.id : (this.add(`${p}.id`, 'must match [a-z][a-z0-9-]*'), '');
    const fields: Record<string, FieldDecl> = {};
    for (const [name, rawField] of Object.entries(this.obj(c.fields, `${p}.fields`) ?? {})) {
      const fp = `${p}.fields.${name}`;
      if (!FIELD.test(name)) this.add(fp, 'field names are words');
      const src = this.source(rawField, fp);
      if (!src) continue;
      const f = rawField as Obj;
      const decl: FieldDecl = { ...src, type: this.oneOf(f.type ?? 'string', ['string', 'date', 'number', 'bool', 'list', 'refs'] as const, `${fp}.type`) };
      if (f.vocabulary !== undefined) {
        decl.vocabulary = this.str(f.vocabulary, `${fp}.vocabulary`, 1, 40);
        if (decl.vocabulary && !vocabs[decl.vocabulary]) this.add(`${fp}.vocabulary`, `no vocabulary "${decl.vocabulary}"`);
      }
      if (f.fallback !== undefined) decl.fallback = this.source(f.fallback, `${fp}.fallback`) ?? undefined;
      fields[name] = decl;
    }
    const names = new Set(Object.keys(fields));
    const key = this.str(c.key, `${p}.key`, 1, 40) ?? '';
    if (key && !names.has(key)) this.add(`${p}.key`, `"${key}" is not a declared field`);

    const d = this.obj(c.display, `${p}.display`) ?? {};
    const display: Collection['display'] = { title: this.expr(d.title, `${p}.display.title`, names) };
    if (d.subtitle !== undefined) display.subtitle = this.expr(d.subtitle, `${p}.display.subtitle`, names);
    display.badges = this.arr(d.badges ?? [], `${p}.display.badges`, 5).map((rb, i) => {
      const bp = `${p}.display.badges[${i}]`;
      const b = this.obj(rb, bp) ?? {};
      const badge: Badge = { text: this.expr(b.text, `${bp}.text`, names) };
      if (b.background !== undefined) {
        badge.background = this.expr(b.background, `${bp}.background`, names);
        if (!isPathLike(badge.background) && !badge.background.includes('{') && !COLORS.includes(badge.background as Color)) this.add(`${bp}.background`, 'must be a colour token or an expression');
      }
      if (b.when !== undefined) badge.when = this.expr(b.when, `${bp}.when`, names);
      return badge;
    });
    if (d.sort !== undefined) {
      const s = this.obj(d.sort, `${p}.display.sort`) ?? {};
      display.sort = { by: this.expr(s.by, `${p}.display.sort.by`, names), order: this.oneOf(s.order ?? 'asc', ['asc', 'desc'] as const, `${p}.display.sort.order`) };
    }
    display.filters = this.arr(d.filters ?? [], `${p}.display.filters`, 10).map((f, i) => this.known(f, `${p}.display.filters[${i}]`, names));

    const relations = this.arr(c.relations ?? [], `${p}.relations`, 10).map((rr, i) => {
      const r = this.obj(rr, `${p}.relations[${i}]`) ?? {};
      const field = this.known(r.field, `${p}.relations[${i}].field`, names);
      if (field && fields[field]?.type !== 'refs') this.add(`${p}.relations[${i}].field`, `"${field}" must have type refs`);
      return { field, label: this.str(r.label, `${p}.relations[${i}].label`, 1, 40) ?? '' };
    });

    let index: Collection['index'];
    if (c.index !== undefined) {
      const ix = this.obj(c.index, `${p}.index`) ?? {};
      const columns: Record<string, string> = {};
      for (const [header, field] of Object.entries(this.obj(ix.columns ?? {}, `${p}.index.columns`) ?? {})) columns[header] = this.known(field, `${p}.index.columns.${header}`, names);
      index = { path: this.glob(ix.path, `${p}.index.path`) ?? '', generatedBy: this.optStr(ix.generatedBy, `${p}.index.generatedBy`, 100), row: this.expr(ix.row, `${p}.index.row`, names), columns };
    }

    const e = this.obj(c.edit ?? { body: 'none' }, `${p}.edit`) ?? {};
    const form = this.arr(e.form ?? [], `${p}.edit.form`, 20).map((rf, i): FormField => {
      const fp = `${p}.edit.form[${i}]`;
      const f = this.obj(rf, fp) ?? {};
      const field = this.known(f.field, `${fp}.field`, names);
      const control = this.oneOf(f.control, ['select', 'text', 'date', 'list', 'refs'] as const, `${fp}.control`);
      if (control === 'select' && field && !fields[field]?.vocabulary) this.add(`${fp}.control`, `select needs "${field}" to have a vocabulary`);
      if (control === 'refs' && field && fields[field]?.type !== 'refs') this.add(`${fp}.control`, `refs needs "${field}" to have type refs`);
      const out: FormField = { field, control };
      if (f.lockedWhen !== undefined) out.lockedWhen = this.expr(f.lockedWhen, `${fp}.lockedWhen`, names);
      return out;
    });

    return {
      id,
      label: this.str(c.label, `${p}.label`, 1, 60) ?? '',
      item: this.optStr(c.item, `${p}.item`, 40),
      match: this.glob(c.match, `${p}.match`) ?? '',
      frontMatter: this.oneOf(c.frontMatter ?? 'none', ['json-lines', 'yaml-simple', 'none'] as const, `${p}.frontMatter`),
      fields,
      key,
      display,
      relations,
      index,
      edit: { form, body: this.oneOf(e.body ?? 'none', ['markdown', 'none'] as const, `${p}.edit.body`) },
    };
  }
  known(x: unknown, path: string, names: Set<string>): string {
    const s = this.str(x, path, 1, 40) ?? '';
    if (s && !names.has(s)) this.add(path, `"${s}" is not a declared field`);
    return s;
  }
  widget(raw: unknown, p: string, collections: Map<string, Collection>): Widget {
    const w = this.obj(raw, p) ?? {};
    const type = this.oneOf(w.type, ['distribution', 'count', 'latest', 'documents'] as const, `${p}.type`);
    const label = this.str(w.label, `${p}.label`, 1, 60) ?? '';
    if (type === 'documents') return { type, label, roles: w.roles === undefined ? undefined : this.arr(w.roles, `${p}.roles`, 20).map((r, i) => this.str(r, `${p}.roles[${i}]`, 1, 30) ?? '') };
    const collection = this.str(w.collection, `${p}.collection`, 1, 40) ?? '';
    const c = collections.get(collection);
    if (collection && !c) this.add(`${p}.collection`, `no collection "${collection}"`);
    const names = c ? new Set(Object.keys(c.fields)) : null;
    if (type === 'count') return { type, collection, label };
    if (type === 'distribution') {
      const by = names ? this.known(w.by, `${p}.by`, names) : '';
      if (by && c && !c.fields[by]?.vocabulary) this.add(`${p}.by`, `"${by}" needs a vocabulary to be shown as a distribution`);
      return { type, collection, by, label };
    }
    return { type, collection, label, by: this.expr(w.by, `${p}.by`, names), show: this.expr(w.show, `${p}.show`, names) };
  }
}

export function isPathLike(s: string): boolean {
  return /^(doc|file|project)(\.[A-Za-z_][\w-]*)+$/.test(s);
}
