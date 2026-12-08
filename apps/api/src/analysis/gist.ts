import { MD_LINK, UNSAFE_CHARS } from '../github/safe-text.js';

/**
 * A one- or two-sentence summary of what a document says, pulled from its own text (no LLM).
 * Lens never assumes how a repository writes its docs (D-033), so this knows no headings, labels or
 * layouts: it takes the first paragraph or bullet that says something, skipping headings, quotes,
 * tables, code, italic notes and bare links. The title is never returned: it is already on screen.
 * The result is plain text: markup removed, at most two sentences and MAX characters.
 */
const MAX = 260;
const URL = /https?:\/\/\S+/g;

interface Block {
  kind: 'heading' | 'para' | 'item' | 'other';
  text: string;
}

/** Splits markdown into headings, paragraphs and list items (continuation lines join their item). */
function blocks(body: string): Block[] {
  const out: Block[] = [];
  let cur: Block | null = null;
  const flush = () => {
    if (cur && cur.text.trim()) out.push({ ...cur, text: cur.text.trim() });
    cur = null;
  };
  let fence = false;
  for (const raw of body.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (/^\s*(```|~~~)/.test(line)) {
      flush();
      fence = !fence;
      continue;
    }
    if (fence) continue;
    if (!line.trim()) {
      flush();
      continue;
    }
    const h = line.match(/^#{1,6}\s+(.*)$/);
    if (h) {
      flush();
      out.push({ kind: 'heading', text: h[1].trim() });
      continue;
    }
    if (/^\s*\|/.test(line) || /^\s*>/.test(line)) {
      flush();
      out.push({ kind: 'other', text: line });
      continue;
    }
    const li = line.match(/^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/);
    if (li && li[1].length >= 2 && cur?.kind === 'item') {
      cur.text += ' ' + li[2]; // a nested bullet belongs to its parent item
      continue;
    }
    if (li) {
      flush();
      cur = { kind: 'item', text: li[2] };
      continue;
    }
    if (cur) cur.text += ' ' + line.trim();
    else cur = { kind: 'para', text: line.trim() };
  }
  flush();
  return out;
}

function isItalicNote(text: string): boolean {
  return /^[*_][^*_].*[*_]$/.test(text.trim());
}

function usable(text: string): boolean {
  const t = plain(text);
  if (t.length < 20 || /^["']/.test(t)) return false;
  if (t.replace(URL, '').trim().length < 20) return false; // a bare link says nothing
  return !t.endsWith(':') || t.length >= 40; // a long line that introduces a list still says something
}

export function plain(text: string): string {
  return text
    .replace(UNSAFE_CHARS, ' ')
    .replace(MD_LINK, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,;:!?]|$)/g, '$1$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const ABBREV = /\b(e\.g|i\.e|vs|etc|approx|cf|no|fig)\.(?=\s)/gi;
/** Placeholder for dots inside abbreviations while splitting sentences (a control character, built from its code point). */
const GUARD = String.fromCharCode(0);
const GUARD_RE = new RegExp(GUARD, 'g');
/** A sentence ends at . ! or ? followed by a capital, digit, quote or bracket, or a Hebrew letter. */
const SENTENCE_BREAK = new RegExp(String.raw`(?<=[.!?])\s+(?=["'(\[]?[A-Z0-9` + `${String.fromCharCode(0x0590)}-${String.fromCharCode(0x05ff)}])`);

/** At most two sentences and MAX characters, cut at a word boundary. */
export function clip(text: string, max = MAX): string {
  const guarded = text.replace(ABBREV, (m) => m.replace(/\./g, GUARD));
  const sentences = guarded.split(SENTENCE_BREAK).map((s) => s.replace(GUARD_RE, '.'));
  let out = sentences[0] ?? '';
  if (sentences[1] && out.length + 1 + sentences[1].length <= max) out += ' ' + sentences[1];
  if (out.length > max) out = out.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
  return out;
}

const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Final shape: an introducing colon becomes a full stop. */
function finish(text: string): string {
  return capitalize(clip(plain(text).replace(/:\s*$/, '.')));
}

export function gistOf(d: { title: string; body: string }): string {
  for (const b of blocks(d.body)) {
    if ((b.kind === 'para' || b.kind === 'item') && !isItalicNote(b.text) && usable(b.text)) {
      const gist = finish(b.text);
      return repeatsTitle(gist, d.title) ? '' : gist;
    }
  }
  return '';
}

/** True when a summary only restates the title (case, markup and punctuation aside). */
export function repeatsTitle(gist: string, title: string): boolean {
  const norm = (t: string) => plain(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return norm(gist) === norm(title);
}
