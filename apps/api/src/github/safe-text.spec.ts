import { codeSpan, inertText } from './safe-text.js';

describe('inertText', () => {
  it('neutralizes mentions, issue references, links and markup from decision titles', () => {
    const out = inertText('Ping @everyone, fixes #12 and org/repo#3 — [click](https://evil.example) <b>x</b> ![i](http://t/p.png) **bold**');
    expect(out).not.toMatch(/(^|\s)@[a-z]/i);
    expect(out).not.toMatch(/#\d/);
    expect(out).not.toContain('https://');
    expect(out).not.toMatch(/[<>*]/);
    expect(out).toContain('click');
  });

  it('is one bounded line', () => {
    expect(inertText('a\nb\r\nc')).toBe('a b c');
    expect(inertText('x'.repeat(300), 50)).toHaveLength(50);
  });
});

describe('codeSpan', () => {
  it('cannot be broken out of with backticks or newlines', () => {
    expect(codeSpan('docs/D-1-`@x`\n.md')).toBe('`docs/D-1-@x.md`');
  });
});
