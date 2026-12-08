import { diffLines, diffStats } from './diff';

const kinds = (before: string, after: string, context = 3) => diffLines(before, after, context).map((l) => `${l.kind}:${l.text}`);

describe('diffLines', () => {
  it('shows only the changed line with its context', () => {
    const before = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].join('\n');
    const after = ['a', 'b', 'c', 'd', 'E', 'f', 'g', 'h', 'i'].join('\n');
    expect(kinds(before, after, 1)).toEqual(['gap:3 unchanged lines', 'same:d', 'del:e', 'add:E', 'same:f', 'gap:3 unchanged lines']);
  });

  it('finds insertions and deletions in the middle', () => {
    expect(kinds('a\nb\nc', 'a\nx\nb\nc', 0)).toEqual(['gap:1 unchanged line', 'add:x', 'gap:2 unchanged lines']);
    expect(kinds('a\nb\nc', 'a\nc', 0)).toEqual(['gap:1 unchanged line', 'del:b', 'gap:1 unchanged line']);
  });

  it('numbers lines on both sides and treats CRLF like LF', () => {
    const d = diffLines('a\r\nb\r\n', 'a\nB\n');
    expect(d.find((l) => l.kind === 'del')).toMatchObject({ text: 'b', a: 2 });
    expect(d.find((l) => l.kind === 'add')).toMatchObject({ text: 'B', b: 2 });
  });

  it('is empty for identical text, and covers a new or deleted file', () => {
    expect(diffLines('same\ntext', 'same\ntext')).toEqual([]);
    expect(diffStats(diffLines('', '# New\n\nbody'))).toEqual({ add: 3, del: 0 });
    expect(diffStats(diffLines('# Old\nx', ''))).toEqual({ add: 0, del: 2 });
  });
});
