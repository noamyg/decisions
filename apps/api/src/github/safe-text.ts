/**
 * Helpers for untrusted text from repositories' decision files (D-017).
 * Character classes are built from code points so no invisible characters live in the source.
 */
const ch = (code: number) => String.fromCharCode(code);
const range = (from: number, to: number) => `${ch(from)}-${ch(to)}`;

/** Control characters plus bidi overrides/isolates (the "Trojan Source" family). */
export const UNSAFE_CHARS = new RegExp(`[${range(0x00, 0x1f)}${ch(0x7f)}${range(0x202a, 0x202e)}${range(0x2066, 0x2069)}]`, 'g');
/** Markdown links and images, allowing one level of parentheses inside the URL. */
export const MD_LINK = /!?\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g;
/** Zero-width space: breaks GitHub's @mention and #123 auto-linking without changing what people read. */
const ZWSP = ch(0x200b);

/**
 * One line of inert plain text for a PR title, PR body or commit message: no @mentions (no pings),
 * no #123 / GH-123 / owner/repo#1 references, no links, images, HTML or markdown, bounded length.
 */
export function inertText(v: string, max = 120): string {
  const s = v
    .replace(UNSAFE_CHARS, ' ')
    .replace(MD_LINK, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/\b(?:https?|ftp|file|javascript|data):\/*\S*/gi, '[link]')
    .replace(/\bwww\.\S+/gi, '[link]')
    .replace(/@/g, `@${ZWSP}`)
    .replace(/(^|[\s(])(#|GH-)(\d)/gi, `$1$2${ZWSP}$3`)
    .replace(/([A-Za-z0-9-]+\/[A-Za-z0-9._-]+)#(\d)/g, `$1#${ZWSP}$2`)
    .replace(/[`*_~|>\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** A markdown code span: GitHub does not resolve mentions or references inside it. */
export function codeSpan(v: string, max = 200): string {
  return '`' + v.replace(/[`\r\n]/g, '').slice(0, max) + '`';
}
