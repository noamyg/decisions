import { parseLensMd, validateDeclaration, type LensDeclaration } from './declaration.js';
import { buildTree, classify, evaluateWidgets, globToRegExp, readFrontMatter, resolve, resolveText, sortItems, toItem, type TreeFolder } from './evaluate.js';
import { AGENTS_END, AGENTS_SECTION, AGENTS_START, LENS_MD_MAINTENANCE } from './templates.js';

function ok(text: string): LensDeclaration {
  const r = parseLensMd(text);
  if (!r.ok) throw new Error(JSON.stringify(r.problems, null, 2));
  return r.declaration;
}
const lensMd = (json: unknown) => `# LENS.md\n\n\`\`\`json lens\n${JSON.stringify(json)}\n\`\`\`\n`;
const minimal = { lens: 1, project: { name: 'X' } };
const problems = (json: unknown) => {
  const r = validateDeclaration(json);
  return r.ok ? [] : r.problems.map((p) => `${p.path}: ${p.message}`);
};

/** A sample decision-log repository, made up for the tests: no real repository's LENS.md is kept here. */
const sample = ok(
  lensMd({
    lens: 1,
    project: { name: 'Sample' },
    ignore: ['**/node_modules/**', 'docs/drafts/**'],
    vocabularies: { status: { Decided: { color: 'mint' }, Proposed: { color: 'sun' }, Superseded: { color: 'lilac' } } },
    collections: [
      {
        id: 'decisions',
        label: 'Decisions',
        item: 'decision',
        match: 'docs/decisions/D-*.md',
        frontMatter: 'json-lines',
        fields: {
          id: { from: 'frontMatter', key: 'id', fallback: { from: 'fileName', pattern: '^(D-\\d+)' } },
          title: { from: 'frontMatter', key: 'title', fallback: { from: 'heading' } },
          status: { from: 'frontMatter', key: 'status', vocabulary: 'status' },
          date: { from: 'frontMatter', key: 'date', type: 'date' },
          risky: { from: 'frontMatter', key: 'risky', type: 'bool' },
        },
        key: 'id',
        display: {
          title: '{doc.id} — {doc.title}',
          badges: [
            { text: 'doc.status.name', background: 'doc.status.color' },
            { text: 'Risky', background: 'tangerine', when: 'doc.risky' },
          ],
          sort: { by: 'doc.id', order: 'desc' },
        },
        index: { path: 'docs/DECISIONS.md', row: '[{doc.id}]', columns: { Status: 'status' } },
      },
    ],
    documents: [
      { match: 'CLAUDE.md', label: 'Agent rules', role: 'instructions', edit: 'text' },
      { match: '.claude/skills/*/SKILL.md', label: 'Skill', role: 'skill', edit: 'text' },
      { match: 'docs/DECISIONS.md', label: 'Decision index', role: 'index', edit: 'none' },
      { match: 'docs/SPEC.md', label: 'Spec', role: 'spec', edit: 'text' },
      { match: '**/*.md', label: 'Document', edit: 'text' },
    ],
    landing: {
      widgets: [
        { type: 'distribution', collection: 'decisions', by: 'status', label: 'Decisions' },
        { type: 'latest', collection: 'decisions', by: 'doc.date', show: '{doc.id} — {doc.title}', label: 'Latest' },
        { type: 'documents', label: 'Key docs', roles: ['instructions', 'spec'] },
      ],
    },
  }),
);
const decision = (id: string, status: string, date: string, extra = '') =>
  toItem(sample, sample.collections[0], `docs/decisions/${id}-x.md`, `---\nid: "${id}"\ntitle: "T${id}"\nstatus: "${status}"\ndate: "${date}"\n${extra}---\n\n# ${id}\n`);

describe('a declared decision log', () => {
  it('classifies collections, documents (first match wins) and ignored paths', () => {
    expect(classify(sample, 'docs/decisions/D-012-x.md')).toEqual({ kind: 'item', collection: 'decisions' });
    expect(classify(sample, 'docs/DECISIONS.md')).toMatchObject({ kind: 'document', role: 'index', edit: 'none' });
    expect(classify(sample, 'CLAUDE.md')).toMatchObject({ kind: 'document', role: 'instructions', edit: 'text' });
    expect(classify(sample, '.claude/skills/review/SKILL.md')).toMatchObject({ role: 'skill', edit: 'text' });
    expect(classify(sample, 'notes/today.md')).toMatchObject({ kind: 'document', label: 'Document' });
    expect(classify(sample, 'docs/drafts/a.md')).toBeNull();
  });

  it('paints declared badges in their vocabulary colour, and conditional badges only when they apply', () => {
    expect(decision('D-001', 'Decided', '2026-01-01').badges).toEqual([{ text: 'Decided', color: 'mint' }]);
    expect(decision('D-002', 'Proposed', '2026-01-02', 'risky: true\n')).toMatchObject({
      title: 'D-002 — TD-002',
      badges: [{ text: 'Proposed', color: 'sun' }, { text: 'Risky', color: 'tangerine' }],
    });
  });

  it('paints the landing widgets from the declaration', () => {
    const items = [decision('D-001', 'Decided', '2026-01-01'), decision('D-002', 'Decided', '2026-01-02'), decision('D-003', 'Proposed', '2026-01-03')];
    const [dist, latest, docs] = evaluateWidgets(sample, items, ['CLAUDE.md', 'docs/SPEC.md', 'README.md']);
    expect(dist).toMatchObject({ type: 'distribution', total: 3, segments: [{ name: 'Decided', color: 'mint', count: 2 }, { name: 'Proposed', color: 'sun', count: 1 }] });
    expect(latest).toMatchObject({ type: 'latest', text: 'D-003 — TD-003' });
    expect(docs).toMatchObject({ type: 'documents', documents: [{ path: 'CLAUDE.md', role: 'instructions' }, { path: 'docs/SPEC.md', role: 'spec' }] });
  });

  it('picks the newest of several same-day items as the latest (regression: file order won)', () => {
    const items = [decision('D-009', 'Decided', '2026-12-08'), decision('D-050', 'Decided', '2026-12-08'), decision('D-055', 'Decided', '2026-12-08')];
    expect(evaluateWidgets(sample, items, [])[1]).toMatchObject({ type: 'latest', text: 'D-055 — TD-055' });
  });

  it('sorts items as declared (newest id first, numbers in order)', () => {
    const sorted = sortItems(sample.collections[0], [decision('D-009', 'Decided', ''), decision('D-100', 'Decided', ''), decision('D-010', 'Decided', '')]);
    expect(sorted.map((i) => i.key)).toEqual(['D-100', 'D-010', 'D-009']);
  });
});

describe('the fixed words written into an onboarded repository (D-034)', () => {
  it('marks the agent-docs section so a Lens release can find and replace it, and names no vendor (D-048)', () => {
    expect(AGENTS_SECTION.startsWith(AGENTS_START)).toBe(true);
    expect(AGENTS_SECTION.endsWith(AGENTS_END)).toBe(true);
    expect(AGENTS_SECTION).not.toMatch(/claude|gemini|copilot|cursor|openai|anthropic/i);
    expect(AGENTS_SECTION).toContain('silently keeps [LENS.md](LENS.md) up to date');
    expect(LENS_MD_MAINTENANCE.startsWith('## Keeping this file up to date')).toBe(true);
  });
});

describe('field reading', () => {
  const decl = ok(
    lensMd({
      ...minimal,
      vocabularies: { s: { Live: { color: 'blue' } } },
      collections: [
        {
          id: 'specs',
          label: 'Specs',
          match: 'specs/*.md',
          frontMatter: 'yaml-simple',
          fields: {
            id: { from: 'fileName', pattern: '^(\\d+)-' },
            title: { from: 'frontMatter', key: 'title', fallback: { from: 'heading' } },
            state: { from: 'frontMatter', key: 'state', vocabulary: 's' },
            owners: { from: 'frontMatter', key: 'owners', type: 'list' },
          },
          key: 'id',
          display: { title: '#{doc.id} {doc.title}', badges: [{ text: 'doc.state.name', background: 'doc.state.color' }] },
        },
      ],
    }),
  );
  const c = decl.collections[0];

  it('reads yaml-simple front matter, file-name patterns and heading fallbacks', () => {
    const item = toItem(decl, c, 'specs/12-login.md', '---\nstate: Live\nowners: [ana, bo]\n---\n# Login flow\n');
    expect(item).toMatchObject({ key: '12', title: '#12 Login flow', badges: [{ text: 'Live', color: 'blue' }] });
    expect(item.fields.owners).toEqual(['ana', 'bo']);
  });

  it('shows an unknown vocabulary value in the fallback colour, and a file without front matter still works', () => {
    expect(toItem(decl, c, 'specs/3-x.md', '---\nstate: Draft\n---\n').badges).toEqual([{ text: 'Draft', color: 'stone-soft' }]);
    expect(toItem(decl, c, 'specs/4-y.md', '# Only a heading\n')).toMatchObject({ title: '#4 Only a heading', badges: [] });
  });

  it('keeps the body after the front matter, CRLF included', () => {
    expect(readFrontMatter('---\r\na: 1\r\n---\r\nbody', 'json-lines')).toEqual({ data: { a: 1 }, body: 'body' });
    expect(readFrontMatter('---\na: 1\n---\nbody', 'none').body).toBe('---\na: 1\n---\nbody');
  });
});

describe('expressions are lookups, never code', () => {
  const ctx = { doc: { status: { name: 'Open', label: 'Open', color: 'blue' as const, hint: null }, tags: ['a', 'b'] }, project: { name: 'P' } };
  it('resolves paths, templates and literals', () => {
    expect(resolve('doc.status.color', ctx)).toBe('blue');
    expect(resolveText('{doc.status} · {doc.tags} · {project.name}', ctx)).toBe('Open · a, b · P');
    expect(resolve('Plain words', ctx)).toBe('Plain words');
  });
  it('cannot reach prototypes or globals', () => {
    expect(resolve('doc.constructor', ctx)).toBeNull();
    expect(resolve('doc.__proto__', ctx)).toBeNull();
    expect(resolveText('{process.env.HOME}{doc.toString}', ctx)).toBe('');
  });
});

describe('globs', () => {
  it.each([
    ['docs/decisions/D-*.md', 'docs/decisions/D-001-x.md', true],
    ['docs/decisions/D-*.md', 'docs/decisions/sub/D-001.md', false],
    ['**/*.md', 'README.md', true],
    ['**/*.md', 'a/b/c.md', true],
    ['.claude/skills/*/SKILL.md', '.claude/skills/site-test/SKILL.md', true],
    ['docs/?.md', 'docs/ab.md', false],
    ['a+b.md', 'aab.md', false],
  ])('%s ~ %s → %s', (glob, path, expected) => expect(globToRegExp(glob).test(path)).toBe(expected));
});

describe('validation', () => {
  it('needs exactly one json lens block of valid JSON', () => {
    expect(parseLensMd('# nothing')).toMatchObject({ ok: false });
    expect(parseLensMd(lensMd(minimal) + lensMd(minimal))).toMatchObject({ ok: false, problems: [{ message: 'More than one ```json lens block' }] });
    expect(parseLensMd('```json lens\n{ "lens": 1, }\n```')).toMatchObject({ ok: false });
    expect(parseLensMd(lensMd(minimal))).toMatchObject({ ok: true });
  });

  it('reports every problem with its path', () => {
    const col = (extra: object) => ({ ...minimal, collections: [{ id: 'c', label: 'C', match: '*.md', fields: { id: { from: 'fileName', pattern: '(.+)' } }, key: 'id', display: { title: '{doc.id}' }, ...extra }] });
    expect(problems({ ...minimal, vocabularies: { s: { A: { color: '#ff0000' } } } })).toEqual([expect.stringMatching(/^vocabularies\.s\.A\.color: must be a colour token/)]);
    expect(problems(col({ display: { title: '{doc.nope}' } }))).toEqual(['collections[0].display.title: doc.nope is not a declared field']);
    expect(problems(col({ fields: { id: { from: 'fileName', pattern: '^(a+)+$' } } }))).toEqual(['collections[0].fields.id.pattern: nested quantifiers are not allowed']);
    expect(problems(col({ edit: { form: [{ field: 'id', control: 'select' }] } }))).toEqual(['collections[0].edit.form[0].control: select needs "id" to have a vocabulary']);
    expect(problems(col({ match: '../secrets/*.md' }))).toEqual(['collections[0].match: must be relative to the repository root']);
    expect(problems({ ...minimal, landing: { widgets: [{ type: 'count', collection: 'ghost', label: 'G' }] } })).toEqual(['landing.widgets[0].collection: no collection "ghost"']);
    expect(problems({ lens: 2, project: {} })).toEqual(['lens: must be 1 (the format version)', 'project.name: must be text of 1–80 characters']);
  });

  it('refuses an oversized file', () => {
    expect(parseLensMd('x'.repeat(70_000))).toMatchObject({ ok: false });
  });
});

describe('the project tree', () => {
  const decl = sample;
  it('builds folders as directories, folders first, numbers in order, and drops ignored and non-Markdown files', () => {
    const tree = buildTree(['README.md', 'docs/decisions/D-010-b.md', 'docs/decisions/D-002-a.md', 'docs/SPEC.md', 'apps/web/node_modules/x/README.md', 'apps/api/src/main.ts'], decl);
    const names = (f: TreeFolder): unknown[] => f.children.map((n) => (n.type === 'folder' ? { [n.name]: names(n) } : n.name));
    expect(names(tree)).toEqual([{ docs: [{ decisions: ['D-002-a.md', 'D-010-b.md'] }, 'SPEC.md'] }, 'README.md']);
  });
  it('shows every Markdown file as undeclared when there is no LENS.md', () => {
    const tree = buildTree(['README.md', 'notes/a.md'], null);
    expect(tree.children).toEqual([{ type: 'folder', name: 'notes', path: 'notes', children: [{ type: 'file', name: 'a.md', path: 'notes/a.md', kind: 'undeclared' }] }, { type: 'file', name: 'README.md', path: 'README.md', kind: 'undeclared' }]);
  });
});
