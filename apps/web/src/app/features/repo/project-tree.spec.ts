import { TreeFolder } from '../../core/models';
import { fieldText } from './doc-view';
import { filesOf, matchesQuery } from './project-tree';

/** A made-up tree: no repository's real layout is assumed (D-033). */
const tree: TreeFolder = {
  type: 'folder',
  name: '',
  path: '',
  children: [
    {
      type: 'folder',
      name: 'notes',
      path: 'notes',
      children: [
        { type: 'file', name: 'n-1.md', path: 'notes/n-1.md', kind: 'item', collection: 'notes', key: 'N-1', title: 'Cache sessions in Redis' },
        { type: 'file', name: 'n-2.md', path: 'notes/n-2.md', kind: 'item', collection: 'notes', key: 'N-2', title: 'Rotate keys monthly' },
      ],
    },
    { type: 'file', name: 'README.md', path: 'README.md', kind: 'undeclared' },
  ],
};

describe('project tree helpers', () => {
  it('lists every file depth first', () => {
    expect(filesOf(tree).map((f) => f.path)).toEqual(['notes/n-1.md', 'notes/n-2.md', 'README.md']);
  });

  it('matches every word against title, key or path, in any order and case', () => {
    const hits = (q: string) => filesOf(tree).filter((f) => matchesQuery(f, q)).map((f) => f.path);
    expect(hits('redis cache')).toEqual(['notes/n-1.md']);
    expect(hits('n-2')).toEqual(['notes/n-2.md']);
    expect(hits('readme')).toEqual(['README.md']);
    expect(hits('notes keys')).toEqual(['notes/n-2.md']);
    expect(hits('nothing-like-this')).toEqual([]);
  });
});

describe('fieldText', () => {
  it('shows a vocabulary label, a list, or the value itself, and nothing for empty values', () => {
    expect(fieldText({ name: 'Active', label: 'In force', color: 'mint' })).toBe('In force');
    expect(fieldText(['a', 'b'])).toBe('a, b');
    expect(fieldText(3)).toBe('3');
    for (const v of [null, undefined, '', false, []]) expect(fieldText(v)).toBe('');
  });
});
