import type { Decision } from '../decisions/decision.model.js';
import { MD_LINK, UNSAFE_CHARS } from '../github/safe-text.js';

/**
 * A one- or two-sentence summary of what a decision does, pulled from its own text (no LLM).
 * Logs differ: Ricky uses a "## Decision" heading, Madlan often opens with the requester's quote
 * ("**Noam:** …") and then labelled blocks ("**The gate:**", "**Now:**"), others use
 * "- **Decided:** …" bullets. So, in order of preference:
 *   1. the first content under a decision-like heading;
 *   2. the content of a decision-like bold label;
 *   3. the first paragraph or bullet that isn't the requester's quote, context, findings, a note,
 *      or a line about where the decision came from ("Source: a side session…, relayed to this session");
 *   4. the latest "Update:" line, which holds the outcome when every other line is context;
 *   5. nothing. The title is never returned: it is already on screen, so repeating it says nothing.
 * The result is plain text: markup removed, at most two sentences and MAX characters.
 */
const MAX = 260;

const DECISION_HEADING = /^(the )?(decision|decided|outcome|what we decided|resolution|the rule|rule)\b/i;
const PREFER_LABEL = /^(decided|decision|the decision|proposed|now|the gate|the rule|rule|we decided|outcome|resolution|in short|summary|tl;?dr)\b/i;
const SKIP_LABEL = /^(noam|context|found|background|why|problem|question|questions|note|notes|asked|request|requested|evidence|rejected|alternatives|consequences|updates?|open question|brief|gap|options|conflict|to decide|cause|symptom)\b/i;
const UPDATE_LABEL = /^updates?$/i;
/** Meta lines about other decisions, not about what this one does. */
const META_LINE = /^(revises|amends|replaces|supersedes|same (format )?as|see|decided in)\b/i;
/** Not a meta line: "Replaces the D-027 budget actions with a spend limit…" says what changed, at some length. */
const CHANGE_LINE = /^(revises|amends|replaces|supersedes) (the|a|an|our|its)\b/i;
const CHANGE_MIN = 60;
/** Where a decision came from, not what it does ("Source: a side session with Noam, relayed to this session."). */
const PROVENANCE = /^source\b|\b(side|main) session\b|\brelayed\b/i;
const PROVENANCE_MAX = 200;
/** A leading italic note sentence ("*Source: …, relayed to this session.* The rest…"). */
const LEAD_NOTE = /^([*_])(?!\1)(?:(?!\1).){20,}[.!?]\1\s+(?=\S)/;
const URL = /https?:\/\/\S+/g;
/** An option that lost ("WhatsApp — rejected: …") describes what was not chosen. */
const REJECTED_ITEM = /^.{0,40}\brejected\b\s*[:.]/i;
/** A short leading tag sentence that points elsewhere ("Brief constraint #7.", "Per D-012."). */
const TAG_SENTENCE = /^[^.!?]{0,24}(#\d+|\bD-\d+\b|\bconstraint\b)[^.!?]{0,12}[.!?]\s+(?=\S)/i;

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

/** A leading bold label such as "**Decided:**", "**The gate:**" or "**Noam:**", and the text after it. */
function label(text: string): { name: string; rest: string } | null {
  const m = text.match(/^\*\*([^*]{1,90}?)\*\*\s*[:.\-–—]?\s*(.*)$/) ?? text.match(/^([A-Z][A-Za-z ]{1,30}):\s+(.*)$/);
  if (!m) return null;
  return { name: m[1].replace(/[:.]\s*$/, '').trim(), rest: m[2].trim() };
}

function isItalicNote(text: string): boolean {
  return /^[*_][^*_].*[*_]$/.test(text.trim());
}

function usable(text: string): boolean {
  const t = plain(text);
  if (t.length < 20 || /[;,]$/.test(t) || /^["']/.test(t) || REJECTED_ITEM.test(t)) return false;
  if (META_LINE.test(t) && !(CHANGE_LINE.test(t) && t.length >= CHANGE_MIN)) return false;
  if (PROVENANCE.test(t) && t.length < PROVENANCE_MAX) return false;
  if (t.replace(URL, '').trim().length < 20) return false; // a bare link ("AWS doc: https://…") says nothing
  return !t.endsWith(':') || t.length >= 40; // a long line that introduces a list still states the decision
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

/** Final shape: an introducing colon becomes a full stop, and a leading tag sentence ("Brief constraint #7.") is dropped. */
function finish(text: string): string {
  let t = plain(text).replace(/:\s*$/, '.');
  const tag = t.match(TAG_SENTENCE);
  if (tag && t.length - tag[0].length >= 40) t = t.slice(tag[0].length);
  return capitalize(clip(t));
}

export function gistOf(d: Pick<Decision, 'title' | 'body'>): string {
  const bs = blocks(d.body)
    .filter((b) => !(b.kind === 'heading' && /^D-\d+\b/.test(b.text)))
    .map((b) => (b.kind === 'para' || b.kind === 'item' ? { ...b, text: b.text.replace(LEAD_NOTE, '') } : b));
  const content = (b: Block) => b.kind === 'para' || b.kind === 'item';

  // 1. A decision-like heading: its first usable paragraph or bullet.
  for (let i = 0; i < bs.length; i++) {
    if (bs[i].kind !== 'heading' || !DECISION_HEADING.test(plain(bs[i].text))) continue;
    for (let j = i + 1; j < bs.length && bs[j].kind !== 'heading'; j++) {
      if (content(bs[j]) && usable(bs[j].text) && !isItalicNote(bs[j].text)) return notTitle(finish(stripPreferLabel(bs[j].text)), d.title);
    }
  }

  // 2. A decision-like bold label: its own text, or the first usable block after it.
  for (let i = 0; i < bs.length; i++) {
    if (!content(bs[i])) continue;
    const l = label(bs[i].text);
    if (!l || !PREFER_LABEL.test(l.name)) continue;
    if (usable(l.rest)) return notTitle(finish(l.rest), d.title);
    for (let j = i + 1; j < bs.length && bs[j].kind !== 'heading'; j++) {
      if (content(bs[j]) && usable(bs[j].text)) return notTitle(finish(stripPreferLabel(bs[j].text)), d.title);
    }
  }

  // 3. The first plain paragraph or bullet that isn't a quote, context, finding or note.
  let skipping = false;
  for (const b of bs) {
    if (b.kind === 'heading') {
      skipping = SKIP_LABEL.test(plain(b.text));
      continue;
    }
    if (skipping || !content(b) || isItalicNote(b.text)) continue;
    const l = label(b.text);
    if (l && (SKIP_LABEL.test(l.name) || PROVENANCE.test(l.name))) continue;
    if (usable(b.text)) return notTitle(finish(b.text), d.title);
  }

  // 4. Only context, options and updates: the latest update says where the decision landed.
  for (let i = bs.length - 1; i >= 0; i--) {
    if (!content(bs[i])) continue;
    const l = label(bs[i].text);
    if (l && UPDATE_LABEL.test(l.name) && usable(l.rest)) return notTitle(finish(l.rest), d.title);
  }

  // 5. Nothing usable. An empty summary is not shown; the title is already on screen.
  return '';
}

/** True when a summary only restates the title (case, markup and punctuation aside). */
export function repeatsTitle(gist: string, title: string): boolean {
  const norm = (t: string) => plain(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return norm(gist) === norm(title);
}

const notTitle = (gist: string, title: string) => (repeatsTitle(gist, title) ? '' : gist);

function stripPreferLabel(text: string): string {
  const l = label(text);
  return l && PREFER_LABEL.test(l.name) && l.rest ? l.rest : text;
}
