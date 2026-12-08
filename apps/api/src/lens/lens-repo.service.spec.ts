import { HttpException } from '@nestjs/common';
import type { GithubService } from '../github/github.service.js';
import { parseLensMd } from './declaration.js';
import { LensRepoService, slug } from './lens-repo.service.js';

const LENS = `# LENS.md\n\n\`\`\`json lens\n${JSON.stringify({
  lens: 1,
  project: { name: 'Sample' },
  ignore: ['drafts/**'],
  vocabularies: { status: { Decided: { color: 'mint' }, Proposed: { color: 'sun' } } },
  collections: [
    {
      id: 'decisions',
      label: 'Decisions',
      match: 'docs/decisions/D-*.md',
      frontMatter: 'json-lines',
      fields: { id: { from: 'frontMatter', key: 'id' }, title: { from: 'frontMatter', key: 'title' }, status: { from: 'frontMatter', key: 'status', vocabulary: 'status' } },
      key: 'id',
      display: { title: '{doc.id} — {doc.title}', badges: [{ text: 'doc.status.name', background: 'doc.status.color' }] },
      edit: { form: [{ field: 'status', control: 'select' }], body: 'markdown' },
    },
  ],
  documents: [{ match: '*.md', role: 'guide', edit: 'text' }],
  landing: { widgets: [{ type: 'distribution', collection: 'decisions', by: 'status', label: 'Decisions' }] },
})}\n\`\`\`\n`;

const FILES: Record<string, string> = {
  'LENS.md': LENS,
  'README.md': '# Sample\n\nHello world.\n',
  'NOTE.md': '---\nowner: someone\n---\n# Note\n\nText.\n',
  'docs/decisions/D-001-a.md': '---\nid: "D-001"\ntitle: "First"\nstatus: "Decided"\n---\n# D-001\n',
  'docs/decisions/D-002-b.md': '---\nid: "D-002"\ntitle: "Second"\nstatus: "Proposed"\n---\n# D-002\n',
  'drafts/x.md': '# ignored\n',
};

/** A fake GitHub: one repository, the App installed, one waiting Lens PR, and a record of every call. */
function fakeGithub(opts: { installed?: boolean; noLens?: boolean; empty?: boolean } = {}) {
  const names = Object.keys(FILES).filter((p) => !(opts.noLens && p === 'LENS.md'));
  const calls: { path: string; method: string; body?: unknown; token?: string }[] = [];
  const gh = {
    appConfigured: true,
    appLogin: 'lens-app[bot]',
    installUrl: 'https://github.com/apps/lens-app/installations/new',
    appRepos: async () => new Map(opts.installed === false ? [] : [['acme/docs', 7]]),
    installationToken: async () => 'inst-token',
    async request(path: string, init: RequestInit = {}, token?: string) {
      calls.push({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body as string) : undefined, token });
      if (path === '/repos/acme/docs') return { name: 'docs', full_name: 'acme/docs', private: true, description: null, default_branch: 'main', pushed_at: '2026-12-01T00:00:00Z', html_url: 'https://github.com/acme/docs', owner: { login: 'acme' } };
      if (path.startsWith('/repos/acme/docs/git/trees/main') && opts.empty) throw new HttpException('Git Repository is empty.', 409);
      if (path.startsWith('/repos/acme/docs/git/trees/main')) return { truncated: false, tree: [...names.map((p) => ({ path: p, type: 'blob', sha: `sha-${p}`, size: FILES[p].length })), { path: 'src/main.ts', type: 'blob', sha: 's', size: 1 }, { path: '.cursor/rules/style.mdc', type: 'blob', sha: 'c', size: 1 }] };
      if (path.endsWith('/git/ref/heads/main')) return { object: { sha: 'head' } };
      if (path.endsWith('/git/commits/head')) return { tree: { sha: 'base-tree' } };
      if (path.endsWith('/git/trees')) return { sha: 'new-tree' };
      if (path.endsWith('/git/commits')) return { sha: 'new-commit' };
      if (path.endsWith('/git/refs')) return {};
      if (path.endsWith('/pulls')) return { html_url: 'https://github.com/acme/docs/pull/9', number: 9 };
      throw new HttpException('not found', 404);
    },
    async paginate(path: string) {
      calls.push({ path, method: 'GET' });
      if (path.includes('/pulls?state=open'))
        return [
          { number: 5, html_url: 'u5', title: 'Status', head: { ref: 'lens/status-x', repo: { full_name: 'acme/docs' } }, user: { login: 'lens-app[bot]' } },
          { number: 6, html_url: 'u6', title: 'Fork', head: { ref: 'lens/evil', repo: { full_name: 'evil/docs' } }, user: { login: 'evil' } },
          { number: 7, html_url: 'u7', title: 'Human', head: { ref: 'feature', repo: { full_name: 'acme/docs' } }, user: { login: 'dev' } },
        ];
      if (path.includes('/pulls/5/files')) return [{ filename: 'docs/decisions/D-002-b.md' }];
      return [];
    },
    async graphql(_q: string, v: { expr: string }) {
      calls.push({ path: `graphql ${v.expr}`, method: 'POST' });
      const dir = v.expr.slice('main:'.length);
      const entries = names
        .filter((p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '') === dir)
        .map((p) => ({ path: p, oid: `sha-${p}`, object: { text: FILES[p] } }));
      return { data: { repository: { object: { entries } } } };
    },
  };
  return { gh: gh as unknown as GithubService, calls };
}

describe('branch names', () => {
  it('never end a cut title with a dash (regression: "…-b--stamp")', () => {
    expect(slug('Change status of docs/decisions/D-002-b.md')).toBe('change-status-of-docs-decisions-d-002-b');
    expect(slug('!!!')).toBe('change');
  });
});

describe('LensRepoService (against a fake GitHub)', () => {
  it('paints the card from LENS.md and reads each folder once', async () => {
    const { gh, calls } = fakeGithub();
    const card = await new LensRepoService(gh).card('acme/docs');
    expect(card.repo).toMatchObject({ fullName: 'acme/docs', markdownCount: 5, onboarded: true, valid: true });
    expect(card.widgets).toEqual([{ type: 'distribution', label: 'Decisions', total: 2, segments: [expect.objectContaining({ name: 'Decided', count: 1 }), expect.objectContaining({ name: 'Proposed', count: 1 })] }]);
    expect(calls.filter((c) => c.path.startsWith('graphql')).map((c) => c.path)).toEqual(['graphql main:', 'graphql main:docs/decisions']);
  });

  it('gives a repository without LENS.md the always-available view: facts, every file undeclared, nothing editable', async () => {
    const { gh } = fakeGithub({ noLens: true });
    const s = new LensRepoService(gh);
    expect(await s.card('acme/docs')).toMatchObject({ access: true, project: null, widgets: [], repo: { onboarded: false, valid: false, markdownCount: 5 } });
    const kinds = new Set(JSON.stringify((await s.tree('acme/docs')).tree).match(/"kind":"\w+"/g));
    expect([...kinds]).toEqual(['"kind":"undeclared"']);
    expect((await s.file('acme/docs', 'README.md')).edit).toEqual({ text: false, form: null });
  });

  it('reports agent docs of any vendor, and an empty repository (D-048)', async () => {
    const card = await new LensRepoService(fakeGithub({ noLens: true }).gh).card('acme/docs');
    expect(card.repo).toMatchObject({ onboarded: false, empty: false, agentDocs: ['.cursor/rules/'] });
    const empty = await new LensRepoService(fakeGithub({ empty: true }).gh).card('acme/docs');
    expect(empty.repo).toMatchObject({ onboarded: false, empty: true, agentDocs: [], markdownCount: 0 });
  });

  it('shows no data at all when the App is not installed', async () => {
    const { gh, calls } = fakeGithub({ installed: false });
    const s = new LensRepoService(gh);
    expect(await s.card('acme/docs')).toMatchObject({ access: false, repo: null, installUrl: expect.stringContaining('installations/new') });
    await expect(s.tree('acme/docs')).rejects.toMatchObject({ status: 403 });
    await expect(s.file('acme/docs', 'README.md')).rejects.toMatchObject({ status: 403 });
    expect(calls).toEqual([]);
  });

  it('builds the tree with item titles, badges and the waiting Lens PR, without ignored or non-Markdown files', async () => {
    const { gh } = fakeGithub();
    const { tree, pending } = await new LensRepoService(gh).tree('acme/docs');
    const decisions = (tree.children[0] as { children: { children: unknown[] }[] }).children[0].children;
    expect(decisions[1]).toMatchObject({ path: 'docs/decisions/D-002-b.md', title: 'D-002 — Second', badges: [{ text: 'Proposed', color: 'sun' }], pending: [5] });
    expect(JSON.stringify(tree)).not.toMatch(/drafts|main\.ts/);
    expect(pending).toEqual([{ number: 5, url: 'u5', title: 'Status', paths: ['docs/decisions/D-002-b.md'] }]);
  });

  it('serves a file with its form, and refuses one Lens does not show', async () => {
    const { gh } = fakeGithub();
    const s = new LensRepoService(gh);
    const f = await s.file('acme/docs', 'docs/decisions/D-001-a.md');
    expect(f).toMatchObject({ sha: 'sha-docs/decisions/D-001-a.md', kind: { kind: 'item' }, edit: { text: true, form: [{ field: 'status', control: 'select', locked: false }] } });
    expect(f.edit.form![0].options!.map((o) => o.name)).toEqual(['Decided', 'Proposed']);
    expect((await s.file('acme/docs', 'README.md')).file).toMatchObject({ title: 'Sample', words: 4 });
    await expect(s.file('acme/docs', 'drafts/x.md')).rejects.toMatchObject({ status: 404 });
  });

  // Regression: a leading --- block on a file no collection reads was shown as two rules and raw lines.
  it('sets a leading front-matter block apart on any file, verbatim', async () => {
    const f = await new LensRepoService(fakeGithub().gh).file('acme/docs', 'NOTE.md');
    expect(f.frontMatter).toBe('---\nowner: someone\n---\n');
    expect(f.body).toBe('# Note\n\nText.\n');
    expect(f.text).toBe(f.frontMatter! + f.body);
  });

  it('previews onboarding without writing: a new LENS.md that Lens can read, and a new AGENTS.md (M7)', async () => {
    const { gh, calls } = fakeGithub({ noLens: true });
    const p = await new LensRepoService(gh).previewOnboarding('acme/docs');
    expect(p.kind).toBe('onboard');
    expect(p.files.map((f) => [f.path, f.before])).toEqual([['LENS.md', null], ['AGENTS.md', null]]);
    expect(parseLensMd(p.files[0].after!)).toMatchObject({ ok: true });
    expect(calls.filter((c) => c.method === 'POST' && !c.path.startsWith('graphql'))).toEqual([]);
  });

  it('opens the onboarding PR as the App, with Markdown files only, when asked (M7)', async () => {
    const { gh, calls } = fakeGithub({ noLens: true });
    const res = await new LensRepoService(gh).onboard('acme/docs', 'noamyg');
    expect(res.files).toEqual(['LENS.md', 'AGENTS.md']);
    const writes = calls.filter((c) => c.method === 'POST' && !c.path.startsWith('graphql'));
    expect(writes.map((c) => c.path)).toEqual(['/repos/acme/docs/git/trees', '/repos/acme/docs/git/commits', '/repos/acme/docs/git/refs', '/repos/acme/docs/pulls']);
    expect(writes.every((c) => c.token === 'inst-token')).toBe(true);
    expect((writes[3].body as { title: string }).title).toBe('Onboard to Lens: add LENS.md');
  });

  it("offers a refresh when an onboarded repository's Lens words are older than this release, and refuses an empty repository", async () => {
    const s = new LensRepoService(fakeGithub().gh);
    expect((await s.card('acme/docs')).repo).toMatchObject({ onboarded: true, lensOutdated: true });
    const p = await s.previewOnboarding('acme/docs');
    expect(p.kind).toBe('refresh');
    expect(p.files.map((f) => f.path)).toEqual(['LENS.md', 'AGENTS.md']);
    expect(p.files[0].after!.startsWith(FILES['LENS.md'].trimEnd())).toBe(true); // the declaration is kept as it was
    await expect(new LensRepoService(fakeGithub({ empty: true }).gh).previewOnboarding('acme/docs')).rejects.toMatchObject({ status: 409 });
  });

  it('opens the PR as the App: commit first, then the lens/ branch, then the PR', async () => {
    const { gh, calls } = fakeGithub();
    const res = await new LensRepoService(gh).propose(
      'acme/docs',
      { changes: [{ op: 'fields', path: 'docs/decisions/D-002-b.md', values: { status: 'Decided' }, baseSha: 'sha-docs/decisions/D-002-b.md' }, { op: 'delete', path: 'README.md', baseSha: 'sha-README.md' }] },
      'noamyg',
    );
    expect(res).toMatchObject({ number: 9, files: ['docs/decisions/D-002-b.md', 'README.md'] });
    const writes = calls.filter((c) => c.method === 'POST' && !c.path.startsWith('graphql'));
    expect(writes.map((c) => c.path)).toEqual(['/repos/acme/docs/git/trees', '/repos/acme/docs/git/commits', '/repos/acme/docs/git/refs', '/repos/acme/docs/pulls']);
    expect(writes.every((c) => c.token === 'inst-token')).toBe(true);
    expect((writes[0].body as { tree: unknown[] }).tree).toEqual([
      { path: 'docs/decisions/D-002-b.md', mode: '100644', type: 'blob', content: FILES['docs/decisions/D-002-b.md'].replace('"Proposed"', '"Decided"') },
      { path: 'README.md', mode: '100644', type: 'blob', sha: null },
    ]);
    expect((writes[2].body as { ref: string }).ref).toMatch(/^refs\/heads\/lens\/change-status-of-docs-decisions-d-002-b-[a-z0-9]+$/);
    expect((writes[3].body as { body: string }).body).toContain('Proposed in Lens by `noamyg`.');
  });

  it('refuses a proposal before writing anything', async () => {
    const { gh, calls } = fakeGithub();
    await expect(new LensRepoService(gh).propose('acme/docs', { changes: [{ op: 'create', path: 'src/x.ts', text: 'x' }] }, null)).rejects.toMatchObject({ status: 403 });
    expect(calls.filter((c) => c.method === 'POST' && !c.path.startsWith('graphql'))).toEqual([]);
  });

  it('previews the exact commit, before and after per file, and writes nothing', async () => {
    const { gh, calls } = fakeGithub();
    const p = 'docs/decisions/D-002-b.md';
    const r = await new LensRepoService(gh).preview('acme/docs', {
      changes: [
        { op: 'fields', path: p, values: { status: 'Decided' }, baseSha: `sha-${p}`, body: '# D-002, rewritten\n' },
        { op: 'create', path: 'NOTES.md', text: '# Notes\n' },
        { op: 'delete', path: 'README.md', baseSha: 'sha-README.md' },
      ],
    });
    expect(r.files).toEqual([
      { path: p, before: FILES[p], after: '---\nid: "D-002"\ntitle: "Second"\nstatus: "Decided"\n---\n# D-002, rewritten\n' },
      { path: 'NOTES.md', before: null, after: '# Notes\n' },
      { path: 'README.md', before: FILES['README.md'], after: null },
    ]);
    expect(calls.filter((c) => c.method === 'POST' && !c.path.startsWith('graphql'))).toEqual([]);
  });

  it('gives Analyze the document as LENS.md describes it, with its collection to compare against', async () => {
    const { gh } = fakeGithub();
    const s = new LensRepoService(gh);
    const item = await s.analysisInput('acme/docs', 'docs/decisions/D-001-a.md');
    expect(item.doc).toMatchObject({ key: 'D-001', title: 'D-001 — First', kind: 'Decisions', body: '# D-001\n', badges: [{ text: 'Decided', color: 'mint' }] });
    expect(item.doc.facts).toContain('status: Decided');
    expect(item.peers?.map((d) => d.path)).toEqual(['docs/decisions/D-001-a.md', 'docs/decisions/D-002-b.md']);
    expect(item.ctx.keys).toEqual(new Set(['D-001', 'D-002']));
    const doc = await s.analysisInput('acme/docs', 'README.md');
    expect(doc).toMatchObject({ doc: { kind: 'guide', title: 'Sample', key: null }, peers: null, ctx: { keys: null } });
    await expect(s.analysisInput('acme/docs', 'drafts/x.md')).rejects.toMatchObject({ status: 404 });
  });
});
