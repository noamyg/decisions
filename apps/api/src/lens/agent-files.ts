/**
 * Agent docs: the instruction files coding agents read, from every vendor (D-048). Lens recognises them by name only,
 * as a fact about the repository (like its file count), and never assumes how they are written (D-033).
 * To support another agent, add a line here.
 */

/** Markdown agent docs, matched by file name in any folder. Lens may write its marked section into these (D-034). */
const MARKDOWN_ANYWHERE = new Set(['agents.md', 'claude.md', 'gemini.md']);

/** Markdown agent docs at fixed paths (case-insensitive). */
const MARKDOWN_AT = [/^\.github\/copilot-instructions\.md$/i, /^\.github\/instructions\/[^/]+\.instructions\.md$/i, /^\.junie\/guidelines\.md$/i];

/** Other agent files and folders: recognised as evidence, never written (Lens writes only `.md`). */
const OTHER_FILES = new Set(['.cursorrules', '.windsurfrules', '.clinerules']);
const OTHER_FOLDERS = ['.cursor/rules/', '.windsurf/rules/', '.clinerules/', '.claude/', '.gemini/', '.codex/', '.kiro/steering/'];

const MAX = 20;

export function isMarkdownAgentDoc(path: string): boolean {
  const name = path.split('/').pop()!.toLowerCase();
  return MARKDOWN_ANYWHERE.has(name) || MARKDOWN_AT.some((re) => re.test(path));
}

/**
 * The agent docs in a list of repository paths, shortest first, at most 20. A folder such as `.cursor/rules/` is
 * reported once, as the folder, however many files it holds.
 */
export function agentDocs(paths: Iterable<string>): string[] {
  const found = new Set<string>();
  for (const p of paths) {
    if (isMarkdownAgentDoc(p)) found.add(p);
    else if (OTHER_FILES.has(p.toLowerCase())) found.add(p);
    else {
      const folder = OTHER_FOLDERS.find((f) => p.toLowerCase().startsWith(f));
      if (folder) found.add(folder);
    }
  }
  return [...found].sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b)).slice(0, MAX);
}

/** Markdown agent docs at the repository root: where onboarding writes Lens's section (D-048). */
export function rootAgentDocs(paths: Iterable<string>): string[] {
  return [...paths].filter((p) => !p.includes('/') && isMarkdownAgentDoc(p)).sort();
}
