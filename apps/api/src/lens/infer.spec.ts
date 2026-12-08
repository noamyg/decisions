import { parseLensMd, validateDeclaration } from './declaration.js';
import { classify, readFields, toItem } from './evaluate.js';
import { fieldName, inferDeclaration } from './infer.js';
import { renderLensMd } from './onboarding.js';

/** Made-up repositories only (D-034): no real repository's layout is assumed or kept here. */
const rec = (n: number, state: string, extra = '') =>
  `---\nref: "R-${String(n).padStart(3, '0')}"\nname: "Record ${n}"\nstate: "${state}"\nwhen: "2026-0${(n % 9) + 1}-0${(n % 9) + 1}"\ntags: ["a", "b"]\n${extra}---\n# R-${n}\n\nBody ${n}.\n`;

const log = [
  { path: 'notes/log/R-001-first.md', text: rec(1, 'Active') },
  { path: 'notes/log/R-002-second.md', text: rec(2, 'Active', 'replaced_by: ["R-003"]\n') },
  { path: 'notes/log/R-003-third.md', text: rec(3, 'Retired') },
  { path: 'notes/log/R-004-fourth.md', text: rec(4, 'Active') },
  { path: 'notes/INDEX.md', text: '# Index\n\n| Ref | Name | State |\n|---|---|---|\n| [R-001](log/R-001-first.md) | Record 1 | Active |\n| [R-002](log/R-002-second.md) | Record 2 | Active |\n| [R-003](log/R-003-third.md) | Record 3 | Retired |\n| [R-004](log/R-004-fourth.md) | Record 4 | Active |\n' },
];
const skills = ['alpha', 'beta', 'gamma'].map((s) => ({ path: `tools/skills/${s}/GUIDE.md`, text: `---\nname: ${s}\nkind: helper\n---\n# ${s}\n` }));
const loose = ['one', 'two', 'three', 'four'].map((s) => ({ path: `wiki/${s}.md`, text: `# ${s}\n` }));
const root = [
  { path: 'README.md', text: '# Widgets\n\nHello.\n' },
  { path: 'AGENTS.md', text: '# Rules\n' },
  { path: 'ROADMAP.md', text: '# Roadmap\n' },
];
const all = [...log, ...skills, ...loose, ...root];
const infer = (files = all) => inferDeclaration({ name: 'widgets', description: 'Made-up widgets', files });

describe('inferDeclaration (made-up trees)', () => {
  it('always produces a LENS.md that passes the validator', () => {
    for (const files of [all, root, [], log, skills, loose]) {
      const r = infer(files);
      expect(validateDeclaration(r.declaration), JSON.stringify(r.declaration)).toMatchObject({ ok: true });
      expect(parseLensMd(renderLensMd(r.declaration))).toMatchObject({ ok: true });
    }
  });

  it('finds a numbered family in a folder, with its shared fields, key, vocabulary, refs and index', () => {
    const { declaration: d, collections } = infer();
    const c = (d['collections'] as Record<string, any>[]).find((x) => x['match'] === 'notes/log/R-*.md')!;
    expect(c).toMatchObject({ id: 'log', label: 'Log', frontMatter: 'json-lines', key: 'ref' });
    expect(c['fields']).toMatchObject({
      ref: { from: 'frontMatter', key: 'ref', fallback: { from: 'fileName', pattern: '^(R-\\d+)' } },
      state: { from: 'frontMatter', key: 'state', vocabulary: 'state' },
      when: { type: 'date' },
      tags: { type: 'list' },
    });
    expect(c['display']).toMatchObject({ title: '{doc.ref} — {doc.title}', subtitle: '{doc.when}', badges: [{ text: 'doc.state.name' }], sort: { by: 'doc.when', order: 'desc' } });
    expect(c['edit']).toEqual({ form: [{ field: 'state', control: 'select' }, { field: 'when', control: 'date' }, { field: 'tags', control: 'list' }], body: 'markdown' });
    expect(c['index']).toEqual({ path: 'notes/INDEX.md', row: '[{doc.ref}]', columns: { Name: 'name', State: 'state' } });
    expect((d['vocabularies'] as Record<string, unknown>)['state']).toEqual({ Active: { color: 'mint' }, Retired: { color: 'blue' } });
    expect(collections.find((x) => x.id === 'log')).toMatchObject({ count: 4, index: 'notes/INDEX.md' });
  });

  it('declares a refs field when a list points only at other items', () => {
    const files = log.map((f) => (f.path.includes('R-00') ? { ...f, text: f.text.replace('tags: ["a", "b"]', `links: ["R-001"]`) } : f));
    const c = (infer(files).declaration['collections'] as Record<string, any>[])[0];
    expect(c['fields']['links']).toMatchObject({ type: 'refs' });
    expect(c['relations']).toEqual([{ field: 'links', label: 'Links' }]);
  });

  it('finds the same file name in sibling folders, with yaml-simple front matter', () => {
    const c = (infer().declaration['collections'] as Record<string, any>[]).find((x) => x['match'] === 'tools/skills/*/GUIDE.md')!;
    expect(c).toMatchObject({ id: 'skills', frontMatter: 'yaml-simple', key: 'name' });
  });

  it('makes everything else a document: the index read-only, agent docs as instructions, a loose folder as one entry', () => {
    const d = infer().declaration;
    const docs = d['documents'] as Record<string, unknown>[];
    expect(docs).toContainEqual({ match: 'notes/INDEX.md', label: 'Log index', role: 'index', edit: 'none' });
    expect(docs).toContainEqual({ match: 'AGENTS.md', label: 'Rules', role: 'instructions', edit: 'text' });
    expect(docs).toContainEqual({ match: 'ROADMAP.md', label: 'Roadmap', role: 'roadmap', edit: 'text' });
    expect(docs).toContainEqual({ match: 'wiki/*.md', label: 'Wiki', role: 'wiki', edit: 'text' });
    // Every Markdown file ends up declared: nothing is left undeclared.
    const decl = parseLensMd(renderLensMd(d));
    if (!decl.ok) throw new Error('invalid');
    for (const f of all) expect(classify(decl.declaration, f.path)?.kind, f.path).not.toBe('undeclared');
  });

  it('reads the items it declared back the same way', () => {
    const decl = parseLensMd(renderLensMd(infer().declaration));
    if (!decl.ok) throw new Error('invalid');
    const c = decl.declaration.collections.find((x) => x.id === 'log')!;
    expect(readFields(decl.declaration, c, log[1].path, log[1].text).fields).toMatchObject({ ref: 'R-002', state: { name: 'Active' }, when: '2026-03-03' });
    expect(toItem(decl.declaration, c, log[0].path, log[0].text).title).toBe('R-001 — R-1') // no title key here, so the first heading is the title;
  });

  it('lands with a distribution, the latest item and the key docs', () => {
    expect((infer().declaration['landing'] as { widgets: unknown[] }).widgets).toEqual([
      { type: 'distribution', collection: 'log', by: 'state', label: 'Log' },
      { type: 'latest', collection: 'log', by: 'doc.when', show: '{doc.ref} — {doc.title}', label: 'Latest log' },
      { type: 'count', collection: 'skills', label: 'Skills' },
      { type: 'documents', label: 'Key docs', roles: ['readme', 'instructions', 'roadmap'] },
    ]);
  });

  // Regression: a log where every item had the same status lost its status vocabulary, badge and form select.
  it('keeps one repeated value as a vocabulary across ten or more files, and never filters by an empty list', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ path: `notes/log/R-${100 + i}-x.md`, text: `---\nref: "R-${100 + i}"\nstate: "Active"\nlinks: []\ntags: []\n---\n# R\n` }));
    const c = (infer(many).declaration['collections'] as Record<string, any>[])[0];
    expect(c['fields']['state']).toMatchObject({ vocabulary: 'state' });
    expect(c['display']['badges']).toEqual([{ text: 'doc.state.name', background: 'doc.state.color' }]);
    expect(c['display']['filters']).toEqual(['state']);
    expect(c['edit']['form']).toContainEqual({ field: 'state', control: 'select' });
  });

  it('needs at least three files to call something a kind', () => {
    expect(infer([...log.slice(0, 2), ...root]).collections).toEqual([]);
  });

  it('turns front-matter keys into field names', () => {
    expect(fieldName('superseded_by')).toBe('supersededBy');
    expect(fieldName('Last-Reviewed')).toBe('lastReviewed');
    expect(fieldName('9lives')).toBeNull();
    expect(fieldName('---')).toBeNull();
  });
});
