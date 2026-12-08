import { rootAgentDocs } from './agent-files.js';
import { parseLensMd } from './declaration.js';
import { inferDeclaration, type Inference, type InferInput } from './infer.js';
import { ProposalError } from './proposal.js';
import { AGENTS_END, AGENTS_SECTION, AGENTS_START, LENS_FORMAT_URL, LENS_MD_MAINTENANCE } from './templates.js';

/**
 * Onboarding and Lens releases: the first of Lens's two kinds of change (D-034, D-048). Pure: the service reads
 * the files and opens the pull request. Only LENS.md and Markdown agent docs at the root are ever written.
 */

export const LENS_MD = 'LENS.md';
/** The heading that starts Lens's own words in LENS.md, after the declaration. */
const MAINTENANCE_HEADING = '## Keeping this file up to date';
/** Lens's marked section in any version, so a release can replace an older one. */
const SECTION = new RegExp(`${escapeRe(AGENTS_START).replace('v1', 'v\\d+')}[\\s\\S]*?${escapeRe(AGENTS_END)}`);

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A new repository's LENS.md: a short introduction, the declaration, then Lens's words for agents. */
export function renderLensMd(declaration: Record<string, unknown>): string {
  return [
    '# LENS.md',
    '',
    `This file tells [Lens](${LENS_FORMAT_URL}) how this repository keeps its documentation: which kinds of Markdown files exist, where they live, which fields they carry and how to show them. Lens drafted it from the files it found when the repository was onboarded. Change anything that is not right.`,
    '',
    '```json lens',
    JSON.stringify(declaration, null, 2),
    '```',
    '',
    LENS_MD_MAINTENANCE,
    '',
  ].join('\n');
}

/** Lens's words in LENS.md brought to this release, keeping the declaration and anything else people wrote above them. */
export function refreshLensMd(text: string): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const words = LENS_MD_MAINTENANCE.replace(/\n/g, eol);
  const at = text.indexOf(MAINTENANCE_HEADING);
  return at < 0 ? `${text.replace(/\s*$/, '')}${eol}${eol}${words}${eol}` : `${text.slice(0, at)}${words}${eol}`;
}

/** An agent doc with Lens's section: replaced when an older one is there, appended otherwise. Nothing else changes. */
export function withAgentSection(text: string): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const section = AGENTS_SECTION.replace(/\n/g, eol);
  if (SECTION.test(text)) return text.replace(SECTION, section);
  return `${text.replace(/\s*$/, '')}${eol}${eol}${section}${eol}`;
}

const NEW_AGENTS_MD = `# Agent instructions\n\nInstructions for the coding agents that work in this repository, whichever agent that is.\n\n${AGENTS_SECTION}\n`;

export interface OnboardingInput extends InferInput {
  /** LENS.md's text, when the repository already has one. */
  lensMd: string | null;
}

export interface OnboardingPlan {
  /** 'onboard' writes a first LENS.md; 'refresh' brings Lens's own words to this release. */
  kind: 'onboard' | 'refresh';
  upserts: { path: string; content: string }[];
  summary: string[];
  inference: Inference | null;
}

/**
 * What onboarding (or a Lens release) would write. Refuses when there is nothing to change, so a repository
 * already up to date never gets an empty pull request.
 */
export function planOnboarding(input: OnboardingInput): OnboardingPlan {
  const texts = new Map(input.files.map((f) => [f.path, f.text]));
  const agentDocs = rootAgentDocs(texts.keys());
  const upserts: OnboardingPlan['upserts'] = [];
  const summary: string[] = [];
  let inference: Inference | null = null;

  if (input.lensMd === null) {
    inference = inferDeclaration(input);
    const lensMd = renderLensMd(inference.declaration);
    const parsed = parseLensMd(lensMd);
    // Inference must never produce a file Lens can't read; a failure here is a bug in Lens, not in the repository.
    if (!parsed.ok) throw new Error(`Inferred LENS.md is invalid: ${JSON.stringify(parsed.problems.slice(0, 3))}`);
    upserts.push({ path: LENS_MD, content: lensMd });
    summary.push(`Create ${LENS_MD}: ${inference.collections.length} ${inference.collections.length === 1 ? 'collection' : 'collections'}, ${inference.documents} ${inference.documents === 1 ? 'document' : 'documents'}`);
  } else {
    const next = refreshLensMd(input.lensMd);
    if (next !== input.lensMd) {
      upserts.push({ path: LENS_MD, content: next });
      summary.push(`Update Lens's words in ${LENS_MD}`);
    }
  }

  if (agentDocs.length) {
    for (const p of agentDocs) {
      const before = texts.get(p) ?? '';
      const after = withAgentSection(before);
      if (after === before) continue;
      upserts.push({ path: p, content: after });
      summary.push(`${SECTION.test(before) ? 'Update' : 'Add'} Lens's section in ${p}`);
    }
  } else {
    upserts.push({ path: 'AGENTS.md', content: NEW_AGENTS_MD });
    summary.push("Create AGENTS.md with Lens's section");
  }

  if (!upserts.length) throw new ProposalError("Lens's words are already up to date here", 409);
  return { kind: input.lensMd === null ? 'onboard' : 'refresh', upserts, summary, inference };
}

/** True when an onboarded repository's Lens words are older than this release: a refresh PR is due. */
export function isOutdated(lensMd: string, rootDocs: { path: string; text: string }[]): boolean {
  if (refreshLensMd(lensMd) !== lensMd) return true;
  if (!rootDocs.length) return true;
  return rootDocs.some((d) => withAgentSection(d.text) !== d.text);
}
