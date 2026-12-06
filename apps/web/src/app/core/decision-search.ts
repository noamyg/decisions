import { Decision } from './models';

/**
 * Ranked search over one decision log, run in the browser (a log is a few hundred decisions at most).
 *
 * - IDs: a query that is only IDs ("D-111", "d111", "111") returns exactly those decisions. Others that
 *   merely mention them are counted separately, so they can be shown on request instead of burying the hit.
 * - Words: every word must match (AND), in any order, anywhere: ID, title, tags or text. A word matches a
 *   word that starts with it ("intak" → "intake"). Small typos are tolerated in titles and tags.
 *   Case, accents and punctuation are ignored. Very common words ("the", "of") are ignored when other
 *   words are present. Hebrew words match inside words, because Hebrew attaches prefixes such as ה/ב/ל.
 * - "Quoted phrases" must appear as written.
 * - Ranking: an exact ID, then title, then tags, then body. Matching every word in the title, or the whole
 *   query as a phrase, ranks higher. Newer decisions win ties.
 */

export interface SearchHit {
  decision: Decision;
  score: number;
  /** Terms to highlight in the title and snippet. */
  terms: string[];
  /** Text around the first body match, when the title and tags didn't match everything. */
  snippet: string | null;
}

export interface SearchResult {
  hits: SearchHit[];
  /** For an ID-only query: decisions that mention those IDs without being them. */
  mentions: SearchHit[];
  /** The query was only decision IDs. */
  idQuery: boolean;
}

const STOP = new Set(['the', 'a', 'an', 'of', 'in', 'on', 'to', 'and', 'or', 'for', 'with', 'is', 'are', 'by', 'at', 'as']);
const ID_TOKEN = /^d-?(\d{1,5})$|^(\d{1,5})$/i;
/** Hebrew letters (alef to tav), built from code points so no raw Hebrew lives in the source. */
const HEBREW = new RegExp(`[${String.fromCharCode(0x05d0)}-${String.fromCharCode(0x05ea)}]`);
const WORD = /[\p{L}\p{N}]+/gu;

/** Lowercase, accents and Hebrew points removed. */
export function norm(s: string): string {
  return s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
}

function words(s: string): string[] {
  return norm(s).match(WORD) ?? [];
}

export function toId(token: string): string | null {
  const m = token.match(ID_TOKEN);
  if (!m) return null;
  const n = m[1] ?? m[2];
  return `D-${n.padStart(3, '0')}`;
}

/** Splits a query into quoted phrases, IDs and words. */
export function parseQuery(q: string): { phrases: string[]; ids: string[]; terms: string[] } {
  const phrases: string[] = [];
  const rest = q.replace(/"([^"]+)"/g, (_, p: string) => {
    const n = words(p).join(' ');
    if (n) phrases.push(n);
    return ' ';
  });
  const ids: string[] = [];
  const terms: string[] = [];
  for (const raw of rest.split(/\s+/).filter(Boolean)) {
    const id = toId(raw.replace(/[^\w-]/g, ''));
    if (id) ids.push(id);
    else terms.push(...words(raw));
  }
  const meaningful = terms.filter((t) => !STOP.has(t));
  return { phrases, ids, terms: meaningful.length || ids.length || phrases.length ? meaningful : terms };
}

/** Damerau–Levenshtein distance, stopping early once it exceeds 1. */
function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      rowMin = Math.min(rowMin, d[i][j]);
    }
    if (rowMin > 1) return false;
  }
  return d[a.length][b.length] <= 1;
}

type Strength = 'exact' | 'prefix' | 'fuzzy' | null;

function matchWords(term: string, ws: string[], fuzzy: boolean): Strength {
  let best: Strength = null;
  const hebrew = HEBREW.test(term);
  for (const w of ws) {
    if (w === term) return 'exact';
    if (w.startsWith(term) || (hebrew && w.includes(term))) best = 'prefix';
    else if (!best && fuzzy && term.length >= 4 && w.length >= 4 && withinOneEdit(term, w.slice(0, Math.max(term.length, Math.min(w.length, term.length + 1))))) best = 'fuzzy';
  }
  return best;
}

const W = {
  title: { exact: 40, prefix: 30, fuzzy: 14 },
  tags: { exact: 26, prefix: 18, fuzzy: 10 },
  body: { exact: 6, prefix: 4, fuzzy: 0 },
} as const;

interface Indexed {
  d: Decision;
  title: string[];
  tags: string[];
  body: string[];
  titleText: string;
  bodyText: string;
  plainBody: string;
}

/** Markdown reduced to readable text for snippets. */
function plainText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+.*$/gm, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_>|#~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const indexCache = new WeakMap<Decision, Indexed>();
function index(d: Decision): Indexed {
  let ix = indexCache.get(d);
  if (!ix) {
    const plainBody = plainText(d.body);
    ix = { d, title: words(d.title), tags: d.tags.flatMap(words), body: words(plainBody), titleText: words(d.title).join(' '), bodyText: words(plainBody).join(' '), plainBody };
    indexCache.set(d, ix);
  }
  return ix;
}

const idNum = (id: string) => Number(id.replace(/\D/g, '')) || 0;

function snippetFor(ix: Indexed, terms: string[]): string | null {
  const text = ix.plainBody;
  const lower = norm(text);
  let at = -1;
  for (const t of terms) {
    const m = new RegExp(`(^|[^\\p{L}\\p{N}])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').exec(lower);
    if (m && (at < 0 || m.index < at)) at = m.index + m[1].length;
  }
  if (at < 0) return null;
  const start = Math.max(0, text.lastIndexOf(' ', Math.max(0, at - 50)) + 1);
  const end = Math.min(text.length, (text.indexOf(' ', at + 90) + 1 || text.length + 1) - 1);
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
}

export function searchDecisions(all: Decision[], query: string): SearchResult {
  const { phrases, ids, terms } = parseQuery(query);
  if (!phrases.length && !ids.length && !terms.length) return { hits: [], mentions: [], idQuery: false };

  // Only IDs: exactly those decisions; mentions are counted apart.
  if (ids.length && !terms.length && !phrases.length) {
    const wanted = new Set(ids);
    const hits = all.filter((d) => wanted.has(d.id)).map((d) => ({ decision: d, score: 1000, terms: [], snippet: null }));
    const mentions = all
      .filter((d) => !wanted.has(d.id) && ids.some((id) => new RegExp(`\\b${id}\\b`).test(d.body) || d.supersedes.includes(id) || d.supersededBy.includes(id)))
      .map((d) => ({ decision: d, score: 0, terms: [], snippet: snippetFor(index(d), ids.map((i) => i.toLowerCase())) }))
      .sort((a, b) => idNum(b.decision.id) - idNum(a.decision.id));
    return { hits, mentions, idQuery: true };
  }

  const whole = terms.join(' ');
  const hits: SearchHit[] = [];
  for (const d of all) {
    const ix = index(d);
    if (!phrases.every((p) => ix.titleText.includes(p) || ix.bodyText.includes(p) || ix.tags.join(' ').includes(p))) continue;
    let score = 0;
    let allInTitle = true;
    let bodyOnly = false;
    let ok = true;
    for (const t of terms) {
      const title = matchWords(t, ix.title, true);
      const tag = title ? null : matchWords(t, ix.tags, true);
      const body = title || tag ? null : matchWords(t, ix.body, false);
      if (!title && !tag && !body) {
        ok = false;
        break;
      }
      if (!title) allInTitle = false;
      if (body) bodyOnly = true;
      score += title ? W.title[title] : tag ? W.tags[tag] : W.body[body!];
    }
    if (!ok) continue;
    for (const id of ids) {
      if (d.id === id) score += 200;
      else if (new RegExp(`\\b${id}\\b`).test(d.body)) score += 8;
      else {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    if (terms.length && allInTitle) score += 30;
    if (terms.length > 1 && ix.titleText.includes(whole)) score += 25;
    else if (terms.length > 1 && ix.bodyText.includes(whole)) score += 5;
    score += phrases.filter((p) => ix.titleText.includes(p)).length * 25;
    if (['Decided', 'Proposed', 'Open'].includes(d.status)) score += 2;
    hits.push({ decision: d, score, terms, snippet: bodyOnly || (!terms.length && phrases.length) ? snippetFor(ix, [...terms, ...phrases]) : null });
  }
  hits.sort((a, b) => b.score - a.score || idNum(b.decision.id) - idNum(a.decision.id));
  return { hits, mentions: [], idQuery: false };
}

/** Splits text into plain and highlighted parts for the given terms (word-prefix matches). */
export function highlight(text: string, terms: string[]): { text: string; hit: boolean }[] {
  if (!terms.length) return [{ text, hit: false }];
  const parts: { text: string; hit: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(WORD)) {
    const w = norm(m[0]);
    const t = terms.find((t) => w.startsWith(t) || (HEBREW.test(t) && w.includes(t)));
    if (!t) continue;
    const start = m.index!;
    const len = HEBREW.test(t) || w === t ? m[0].length : Math.min(m[0].length, t.length);
    if (start > last) parts.push({ text: text.slice(last, start), hit: false });
    parts.push({ text: text.slice(start, start + len), hit: true });
    last = start + len;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts;
}
