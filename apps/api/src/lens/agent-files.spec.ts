import { agentDocs, isMarkdownAgentDoc, rootAgentDocs } from './agent-files.js';

describe('agent docs, from any vendor (D-048)', () => {
  it('recognises Markdown agent docs by name in any folder, and at their fixed paths', () => {
    for (const p of ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', 'apps/web/AGENTS.md', 'claude.md', '.github/copilot-instructions.md', '.github/instructions/api.instructions.md', '.junie/guidelines.md'])
      expect(isMarkdownAgentDoc(p), p).toBe(true);
    for (const p of ['README.md', 'docs/agents.txt', 'MY-AGENTS.md', '.github/instructions/api.md', 'docs/copilot-instructions.md']) expect(isMarkdownAgentDoc(p), p).toBe(false);
  });

  it('lists every vendor it finds, folders once, shortest paths first', () => {
    const paths = ['src/main.ts', 'README.md', '.cursor/rules/a.mdc', '.cursor/rules/b.mdc', '.claude/skills/x/SKILL.md', 'AGENTS.md', '.cursorrules', 'apps/api/CLAUDE.md', '.windsurfrules', '.clinerules', '.kiro/steering/product.md'];
    expect(agentDocs(paths)).toEqual(['.clinerules', '.cursorrules', '.windsurfrules', 'AGENTS.md', '.claude/', '.cursor/rules/', '.kiro/steering/', 'apps/api/CLAUDE.md']);
  });

  it('finds nothing in a repository no agent works in', () => {
    expect(agentDocs(['README.md', 'docs/SPEC.md', 'src/index.ts', 'claude-notes.md'])).toEqual([]);
    expect(agentDocs([])).toEqual([]);
  });

  it('writes only to Markdown agent docs at the root', () => {
    expect(rootAgentDocs(['CLAUDE.md', 'AGENTS.md', 'apps/x/CLAUDE.md', '.cursorrules', '.github/copilot-instructions.md'])).toEqual(['AGENTS.md', 'CLAUDE.md']);
  });
});
