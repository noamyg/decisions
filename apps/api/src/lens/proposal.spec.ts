import { parseLensMd, type LensDeclaration } from './declaration.js';
import { checkMdPath, editRights, planProposal, ProposalError, setFrontMatterField, setIndexCell, type Change, type RepoFiles } from './proposal.js';

function ok(json: unknown): LensDeclaration {
  const r = parseLensMd(`\`\`\`json lens\n${JSON.stringify(json)}\n\`\`\`\n`);
  if (!r.ok) throw new Error(JSON.stringify(r.problems));
  return r.declaration;
}

/** A made-up repository: a decision log with an index, a few documents, and an undeclared note. */
const decl = ok({
  lens: 1,
  project: { name: 'Sample' },
  vocabularies: { status: { Decided: { color: 'mint' }, Proposed: { color: 'sun' }, Superseded: { color: 'lilac' }, Withdrawn: { color: 'rose' } } },
  collections: [
    {
      id: 'decisions',
      label: 'Decisions',
      match: 'docs/decisions/D-*.md',
      frontMatter: 'json-lines',
      fields: {
        id: { from: 'frontMatter', key: 'id' },
        title: { from: 'frontMatter', key: 'title' },
        status: { from: 'frontMatter', key: 'status', vocabulary: 'status' },
        date: { from: 'frontMatter', key: 'date', type: 'date' },
        tags: { from: 'frontMatter', key: 'tags', type: 'list' },
        supersededBy: { from: 'frontMatter', key: 'superseded_by', type: 'refs' },
      },
      key: 'id',
      display: { title: '{doc.id} — {doc.title}' },
      index: { path: 'docs/DECISIONS.md', row: '[{doc.id}]', columns: { Status: 'status' } },
      edit: {
        form: [
          { field: 'status', control: 'select', lockedWhen: 'doc.supersededBy' },
          { field: 'date', control: 'date' },
          { field: 'tags', control: 'list' },
          { field: 'supersededBy', control: 'refs' },
        ],
        body: 'markdown',
      },
    },
  ],
  documents: [
    { match: 'docs/DECISIONS.md', role: 'index', edit: 'none' },
    { match: 'CLAUDE.md', role: 'instructions', edit: 'text' },
    { match: 'docs/*.md', edit: 'text' },
  ],
});

const D1 = '---\r\nid: "D-001"\r\ntitle: "First"\r\nstatus: "Proposed"\r\ndate: "2026-01-01"\r\ntags: []\r\nsuperseded_by: []\r\n---\r\n\r\n# D-001\r\n\r\nBody.\r\n';
const D2 = '---\nid: "D-002"\ntitle: "Second"\nstatus: "Superseded"\nsuperseded_by: ["D-003"]\n---\n\n# D-002\n';
const INDEX = '# Decisions\n\n| ID | Decision | Status |\n|----|----------|--------|\n| [D-002](decisions/D-002-b.md) | Second | Superseded |\n| [D-001](decisions/D-001-a.md) | First | Proposed (needs a vote) |\n';

function repo(): RepoFiles {
  const files: Record<string, string> = {
    'docs/decisions/D-001-a.md': D1,
    'docs/decisions/D-002-b.md': D2,
    'docs/DECISIONS.md': INDEX,
    'CLAUDE.md': '# Rules\n',
    'docs/SPEC.md': '# Spec\n',
    'notes/todo.md': '# Todo\n',
  };
  return { sha: new Map(Object.keys(files).map((p) => [p, `sha-${p}`])), text: new Map(Object.entries(files)), keys: new Map([['decisions', new Set(['D-001', 'D-002'])]]) };
}
const sha = (p: string) => `sha-${p}`;
const refuse = (changes: Change[], d: LensDeclaration | null = decl) => {
  try {
    planProposal(d, repo(), changes);
  } catch (e) {
    if (e instanceof ProposalError) return `${e.status} ${e.message}`;
    throw e;
  }
  throw new Error('was not refused');
};

describe('paths: Markdown only, inside the repository (D-034)', () => {
  it.each(['src/main.ts', 'docs/x.MD.txt', '.github/workflows/x.yml', 'LENS.md.bak'])('refuses %s', (p) => {
    expect(() => checkMdPath(p)).toThrow(/Markdown files only/);
  });
  it.each(['../x.md', '/etc/x.md', 'a//b.md', './a.md', '.git/x.md', 'a\\b.md', 'a\nb.md', ''])('refuses %j', (p) => {
    expect(() => checkMdPath(p)).toThrow(ProposalError);
  });
  it('accepts a normal path, any case of .md', () => {
    expect(checkMdPath('docs/decisions/D-001-a.md')).toBe('docs/decisions/D-001-a.md');
    expect(checkMdPath('README.MD')).toBe('README.MD');
  });
});

describe('what LENS.md lets people change', () => {
  it('follows the declaration: documents by edit, items by body and form, undeclared never', () => {
    expect(editRights(decl, 'CLAUDE.md')).toMatchObject({ text: true, form: false });
    expect(editRights(decl, 'docs/DECISIONS.md')).toMatchObject({ text: false, form: false });
    expect(editRights(decl, 'docs/decisions/D-001-a.md')).toMatchObject({ text: true, form: true });
    expect(editRights(decl, 'notes/todo.md')).toMatchObject({ text: false, form: false });
    expect(editRights(null, 'CLAUDE.md')).toMatchObject({ text: false, form: false });
  });
});

describe('planning a proposal', () => {
  it('edits, creates, renames and deletes in one commit', () => {
    const plan = planProposal(decl, repo(), [
      { op: 'edit', path: 'CLAUDE.md', text: '# Rules\n\nMore.\n', baseSha: sha('CLAUDE.md') },
      { op: 'create', path: 'docs/decisions/D-003-c.md', text: '---\nid: "D-003"\n---\n' },
      { op: 'rename', path: 'docs/SPEC.md', to: 'docs/SPECIFICATION.md', baseSha: sha('docs/SPEC.md') },
    ]);
    expect(plan.upserts).toEqual([
      { path: 'CLAUDE.md', content: '# Rules\n\nMore.\n' },
      { path: 'docs/decisions/D-003-c.md', content: '---\nid: "D-003"\n---\n' },
      { path: 'docs/SPECIFICATION.md', content: '# Spec\n' },
    ]);
    expect(plan.deletes).toEqual(['docs/SPEC.md']);
    expect(planProposal(decl, repo(), [{ op: 'delete', path: 'docs/SPEC.md', baseSha: sha('docs/SPEC.md') }]).deletes).toEqual(['docs/SPEC.md']);
  });

  it('refuses what LENS.md does not allow', () => {
    expect(refuse([{ op: 'edit', path: 'docs/DECISIONS.md', text: 'x', baseSha: sha('docs/DECISIONS.md') }])).toBe('403 LENS.md does not let people edit docs/DECISIONS.md');
    expect(refuse([{ op: 'edit', path: 'notes/todo.md', text: 'x', baseSha: sha('notes/todo.md') }])).toMatch(/^403 /);
    expect(refuse([{ op: 'create', path: 'notes/new.md', text: 'x' }])).toMatch(/^403 /);
    expect(refuse([{ op: 'rename', path: 'docs/SPEC.md', to: 'notes/SPEC.md', baseSha: sha('docs/SPEC.md') }])).toMatch(/^403 .*create notes\/SPEC\.md/);
    expect(refuse([{ op: 'edit', path: 'CLAUDE.md', text: 'x', baseSha: sha('CLAUDE.md') }], null)).toMatch(/^403 /);
    expect(refuse([{ op: 'create', path: 'src/x.ts', text: 'x' } as Change])).toMatch(/^403 Lens changes Markdown files only/);
  });

  it('refuses stale, missing, duplicate and empty changes', () => {
    expect(refuse([{ op: 'edit', path: 'CLAUDE.md', text: 'x', baseSha: 'old' }])).toMatch(/^409 CLAUDE.md changed since it was opened/);
    expect(refuse([{ op: 'delete', path: 'docs/GONE.md', baseSha: 'x' }])).toMatch(/^404 /);
    expect(refuse([{ op: 'create', path: 'CLAUDE.md', text: 'x' }])).toMatch(/^409 CLAUDE.md already exists/);
    expect(refuse([{ op: 'edit', path: 'CLAUDE.md', text: '# Rules\n', baseSha: sha('CLAUDE.md') }])).toBe('400 CLAUDE.md is unchanged');
    expect(refuse([
      { op: 'edit', path: 'CLAUDE.md', text: 'a', baseSha: sha('CLAUDE.md') },
      { op: 'delete', path: 'CLAUDE.md', baseSha: sha('CLAUDE.md') },
    ])).toMatch(/more than one change/);
    expect(refuse([])).toBe('400 Nothing to propose');
  });

  it("keeps an item's front matter out of text edits, so the form's locks hold", () => {
    const p = 'docs/decisions/D-002-b.md';
    expect(refuse([{ op: 'edit', path: p, text: D2.replace('"Superseded"', '"Decided"'), baseSha: sha(p) }])).toMatch(/with the form/);
    expect(planProposal(decl, repo(), [{ op: 'edit', path: p, text: D2 + '\nMore.\n', baseSha: sha(p) }]).upserts).toHaveLength(1);
  });
});

describe('form changes', () => {
  const p = 'docs/decisions/D-001-a.md';

  it('changes only the field, keeps CRLF, and updates the index row in the same commit', () => {
    const plan = planProposal(decl, repo(), [{ op: 'fields', path: p, values: { status: 'Decided' }, baseSha: sha(p) }]);
    expect(plan.upserts[0]).toEqual({ path: p, content: D1.replace('status: "Proposed"', 'status: "Decided"') });
    expect(plan.upserts[1]).toEqual({ path: 'docs/DECISIONS.md', content: INDEX.replace('| Proposed (needs a vote) |', '| Decided (needs a vote) |') });
    expect(plan.summary).toEqual([`Change status of ${p}`, 'Update its row in docs/DECISIONS.md']);
  });

  it('changes fields and the text of one item in a single change, keeping the new front matter', () => {
    const plan = planProposal(decl, repo(), [{ op: 'fields', path: p, values: { status: 'Decided' }, baseSha: sha(p), body: '\n# New body\n' }]);
    const fm = D1.replace('status: "Proposed"', 'status: "Decided"').match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)![0];
    expect(plan.upserts[0]).toEqual({ path: p, content: fm + '\n# New body\n' });
    expect(plan.summary[0]).toBe(`Change status and the text of ${p}`);
    expect(plan.upserts[1].path).toBe('docs/DECISIONS.md');
  });

  it('writes dates and lists, and adds a missing key', () => {
    const plan = planProposal(decl, repo(), [{ op: 'fields', path: 'docs/decisions/D-002-b.md', values: { date: '2026-02-02', tags: ['a b', 'c'] }, baseSha: sha('docs/decisions/D-002-b.md') }]);
    expect(plan.upserts[0].content).toBe(D2.replace('superseded_by: ["D-003"]', 'superseded_by: ["D-003"]\ndate: "2026-02-02"\ntags: ["a b","c"]'));
  });

  it('refuses locked, unknown and invalid values', () => {
    const q = 'docs/decisions/D-002-b.md';
    expect(refuse([{ op: 'fields', path: q, values: { status: 'Decided' }, baseSha: sha(q) }])).toBe('409 status is locked while doc.supersededBy is set (D-003)');
    expect(refuse([{ op: 'fields', path: p, values: { status: 'Shipped' }, baseSha: sha(p) }])).toMatch(/^400 status must be one of Decided, Proposed/);
    expect(refuse([{ op: 'fields', path: p, values: { title: 'New' }, baseSha: sha(p) }])).toBe('403 title is not in this form');
    expect(refuse([{ op: 'fields', path: p, values: { date: 'tomorrow' }, baseSha: sha(p) }])).toMatch(/must be a date/);
    expect(refuse([{ op: 'fields', path: p, values: { status: 'Proposed' }, baseSha: sha(p) }])).toBe('400 Nothing changed');
    expect(refuse([{ op: 'fields', path: 'CLAUDE.md', values: { status: 'Decided' }, baseSha: sha('CLAUDE.md') }])).toMatch(/^403 LENS.md declares no form/);
  });
});

describe('refs controls (D-053)', () => {
  const p = 'docs/decisions/D-001-a.md';

  it('points an item at another item of its collection', () => {
    const plan = planProposal(decl, repo(), [{ op: 'fields', path: p, values: { supersededBy: ['D-002'] }, baseSha: sha(p) }]);
    expect(plan.upserts[0].content).toBe(D1.replace('superseded_by: []', 'superseded_by: ["D-002"]'));
  });

  it('refuses unknown keys, the item itself, duplicates and non-lists', () => {
    expect(refuse([{ op: 'fields', path: p, values: { supersededBy: ['D-009'] }, baseSha: sha(p) }])).toBe('400 supersededBy can only point at another item of this collection, not D-009');
    expect(refuse([{ op: 'fields', path: p, values: { supersededBy: ['D-001'] }, baseSha: sha(p) }])).toMatch(/not D-001$/);
    expect(refuse([{ op: 'fields', path: p, values: { supersededBy: ['D-002', 'D-002'] }, baseSha: sha(p) }])).toBe('400 supersededBy lists an item twice');
    expect(refuse([{ op: 'fields', path: p, values: { supersededBy: 'D-002' }, baseSha: sha(p) }])).toMatch(/must be a list/);
  });

  it('refuses every key when the collection keys are not known', () => {
    const files = { ...repo(), keys: undefined };
    expect(() => planProposal(decl, files, [{ op: 'fields', path: p, values: { supersededBy: ['D-002'] }, baseSha: sha(p) }])).toThrow(/not D-002/);
  });

  it('is declared only on a field of type refs', () => {
    const r = parseLensMd('```json lens\n' + JSON.stringify({ lens: 1, project: { name: 'x' }, collections: [{ id: 'a', label: 'A', match: 'a/*.md', frontMatter: 'json-lines', fields: { id: { from: 'frontMatter', key: 'id' }, tags: { from: 'frontMatter', key: 'tags', type: 'list' } }, key: 'id', display: { title: '{doc.id}' }, edit: { form: [{ field: 'tags', control: 'refs' }] } }] }) + '\n```\n');
    expect(r).toMatchObject({ ok: false });
    expect(JSON.stringify(r)).toContain('refs needs');
  });
});

describe('text edits that keep every other byte', () => {
  it('sets yaml-simple values plainly when safe, quoted when not', () => {
    expect(setFrontMatterField('---\nstate: Draft\nowner: ana\n---\nbody', 'yaml-simple', 'state', 'Live')).toBe('---\nstate: Live\nowner: ana\n---\nbody');
    expect(setFrontMatterField('---\nstate: Draft\n---\n', 'yaml-simple', 'state', 'a: b')).toBe('---\nstate: "a: b"\n---\n');
    expect(setFrontMatterField('---\nstate: Draft\n---\n', 'yaml-simple', 'state', 'true')).toBe('---\nstate: "true"\n---\n');
    expect(setFrontMatterField('# No front matter\n', 'yaml-simple', 'state', 'Live')).toBe('---\nstate: Live\n---\n# No front matter\n');
  });

  it('does not treat a key name as a pattern', () => {
    expect(setFrontMatterField('---\na.b: 1\naxb: 2\n---\n', 'json-lines', 'a.b', 'x')).toBe('---\na.b: "x"\naxb: 2\n---\n');
  });

  it('leaves the index alone when the row, column or old value is missing', () => {
    expect(setIndexCell(INDEX, '[D-009]', 'Status', 'Proposed', 'Decided')).toBeNull();
    expect(setIndexCell(INDEX, '[D-001]', 'State', 'Proposed', 'Decided')).toBeNull();
    expect(setIndexCell(INDEX, '[D-001]', 'Status', 'Withdrawn', 'Decided')).toBeNull();
  });
});
