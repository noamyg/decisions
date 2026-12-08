import { parseLensMd } from './declaration.js';
import { isOutdated, planOnboarding, refreshLensMd, renderLensMd, withAgentSection } from './onboarding.js';
import { AGENTS_END, AGENTS_SECTION, AGENTS_START, LENS_MD_MAINTENANCE } from './templates.js';

/** Made-up repositories only (D-034). */
const base = { name: 'widgets', description: null };
const docs = [{ path: 'README.md', text: '# Widgets\n' }];

describe('planOnboarding (D-034, D-048)', () => {
  it('writes LENS.md and adds a new AGENTS.md when the repository has no agent docs', () => {
    const plan = planOnboarding({ ...base, files: docs, lensMd: null });
    expect(plan.kind).toBe('onboard');
    expect(plan.upserts.map((u) => u.path)).toEqual(['LENS.md', 'AGENTS.md']);
    expect(parseLensMd(plan.upserts[0].content)).toMatchObject({ ok: true });
    expect(plan.upserts[1].content).toContain(AGENTS_SECTION);
    expect(plan.upserts[1].content).not.toMatch(/claude|gemini|copilot|cursor/i);
  });

  it("adds Lens's section to every Markdown agent doc at the root, and only there", () => {
    const files = [...docs, { path: 'AGENTS.md', text: '# Rules\r\n\r\nBe kind.\r\n' }, { path: 'CLAUDE.md', text: '# More rules\n' }, { path: 'apps/x/CLAUDE.md', text: '# Nested\n' }];
    const plan = planOnboarding({ ...base, files, lensMd: null });
    expect(plan.upserts.map((u) => u.path)).toEqual(['LENS.md', 'AGENTS.md', 'CLAUDE.md']);
    const agents = plan.upserts[1].content;
    expect(agents.startsWith('# Rules\r\n\r\nBe kind.\r\n\r\n')).toBe(true);
    expect(agents).toContain(AGENTS_START);
    expect(agents.includes('\n') && !/[^\r]\n/.test(agents)).toBe(true); // keeps CRLF throughout
  });

  it('only ever writes Markdown files', () => {
    const files = [...docs, { path: '.cursorrules', text: 'x' }, { path: 'GEMINI.md', text: '# G\n' }];
    for (const u of planOnboarding({ ...base, files, lensMd: null }).upserts) expect(u.path).toMatch(/\.md$/);
  });

  it("on a release, refreshes only Lens's own words, keeping the declaration and the rest of each file", () => {
    const old = renderLensMd({ lens: 1, project: { name: 'widgets' } }).replace(LENS_MD_MAINTENANCE, '## Keeping this file up to date\n\nOld words.');
    const agents = `# Rules\n\n${AGENTS_START.replace('v1', 'v0')}\nold section\n${AGENTS_END}\n\nAfter.\n`;
    const plan = planOnboarding({ ...base, files: [...docs, { path: 'AGENTS.md', text: agents }], lensMd: old });
    expect(plan.kind).toBe('refresh');
    expect(plan.inference).toBeNull();
    const [lens, agentsMd] = plan.upserts;
    expect(lens.content).toContain('"name": "widgets"');
    expect(lens.content).toContain(LENS_MD_MAINTENANCE);
    expect(lens.content).not.toContain('Old words.');
    expect(agentsMd.content).toBe(`# Rules\n\n${AGENTS_SECTION}\n\nAfter.\n`);
    expect(plan.summary).toEqual(["Update Lens's words in LENS.md", "Update Lens's section in AGENTS.md"]);
  });

  it('refuses an empty pull request when everything is up to date, and says when a refresh is due', () => {
    const lensMd = renderLensMd({ lens: 1, project: { name: 'widgets' } });
    const agents = withAgentSection('# Rules\n');
    expect(() => planOnboarding({ ...base, files: [{ path: 'AGENTS.md', text: agents }], lensMd })).toThrow(/already up to date/);
    expect(isOutdated(lensMd, [{ path: 'AGENTS.md', text: agents }])).toBe(false);
    expect(isOutdated(lensMd, [{ path: 'AGENTS.md', text: '# Rules\n' }])).toBe(true);
    expect(isOutdated(lensMd.replace('Do this silently', 'Do this'), [{ path: 'AGENTS.md', text: agents }])).toBe(true);
  });

  it('appends its words to a LENS.md that lost them, and leaves a current one unchanged', () => {
    const current = renderLensMd({ lens: 1, project: { name: 'w' } });
    expect(refreshLensMd(current)).toBe(current);
    const bare = '# LENS.md\n\n```json lens\n{"lens":1,"project":{"name":"w"}}\n```\n';
    expect(refreshLensMd(bare).endsWith(`${LENS_MD_MAINTENANCE}\n`)).toBe(true);
    expect(withAgentSection(withAgentSection('# R\n'))).toBe(withAgentSection('# R\n'));
  });
});
