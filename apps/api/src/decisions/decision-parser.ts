import type { Decision } from './decision.model.js';

export const DECISION_FILE = /(?:^|\/)(D-\d{2,})-[^/]*\.md$/i;

/**
 * Parses a Madlan/Ricky-style decision file: front matter of `key: <JSON value>` lines, then markdown.
 * Tolerant: non-JSON values are taken as plain strings, and a missing front matter falls back to the
 * file name and first heading, so a slightly different log still shows up.
 */
export function parseDecision(path: string, text: string, url = ''): Decision {
  const src = text.replace(/\r\n/g, '\n');
  const file = path.split('/').pop() ?? path;
  const fm: Record<string, unknown> = {};
  let body = src;
  const m = src.match(/^---\n([\s\S]*?)\n---\n?/);
  if (m) {
    body = src.slice(m[0].length);
    for (const line of m[1].split('\n')) {
      const kv = line.match(/^(\w+):\s?(.*)$/);
      if (!kv) continue;
      fm[kv[1]] = parseValue(kv[2]);
    }
  }
  const idFromFile = file.match(/^(D-\d+)/i)?.[1]?.toUpperCase() ?? file;
  const heading = body.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const headingStatus = heading?.match(/·\s*(\w+)\s*$/)?.[1];
  return {
    id: str(fm.id) ?? idFromFile,
    title: str(fm.title) ?? heading?.replace(/^D-\d+\s*[—-]\s*/, '') ?? file,
    status: str(fm.status) ?? headingStatus ?? 'Unknown',
    statusNote: str(fm.status_note),
    date: str(fm.date),
    stage: str(fm.stage),
    supersedes: list(fm.supersedes),
    supersededBy: list(fm.superseded_by),
    briefConflict: fm.brief_conflict === true,
    tags: list(fm.tags),
    body: body.trim(),
    file,
    path,
    url,
  };
}

function parseValue(raw: string): unknown {
  const v = raw.trim();
  try {
    return JSON.parse(v);
  } catch {
    if (/^\[.*\]$/.test(v)) return v.slice(1, -1).split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
    if (v === 'true' || v === 'false') return v === 'true';
    return v.replace(/^['"]|['"]$/g, '') || null;
  }
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.length ? v : typeof v === 'number' ? String(v) : null);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? [v] : []);

export function compareIds(a: string, b: string): number {
  return Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, ''));
}
