import { renderMarkdown, resolvePath, slugOf } from './markdown';

const ctx = { path: 'docs/notes/a.md', blobBase: 'https://github.com/acme/widgets/blob/main', mdPaths: new Set(['docs/notes/b.md', 'README.md']) };
const render = (md: string) => renderMarkdown(md, ctx);

describe('renderMarkdown (untrusted text)', () => {
  it('shows raw HTML as text instead of rendering it', () => {
    const html = render('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
  });

  it('never loads images, only shows their alt text', () => {
    const html = render('![tracker](https://evil.example/pixel.png)');
    expect(html).not.toContain('evil.example');
    expect(html).toContain('[image: tracker]');
  });

  it('drops dangerous link schemes and hardens external links', () => {
    expect(render('[x](javascript:alert(1))')).not.toContain('href');
    expect(render('[x](data:text/html,hi)')).not.toContain('href');
    expect(render('[x](//evil.example/a.md)')).not.toContain('href');
    expect(render('[x](https://example.com)')).toContain('rel="noopener noreferrer nofollow"');
  });

  it('opens Markdown files Lens shows inside Lens, and other relative links on GitHub', () => {
    expect(render('[b](b.md#setup)')).toContain('class="mdref" href="?path=docs%2Fnotes%2Fb.md#setup"');
    expect(render('[r](../../README.md)')).toContain('href="?path=README.md"');
    expect(render('[img](../pic.png)')).toContain('href="https://github.com/acme/widgets/blob/main/docs/pic.png"');
    expect(render('[gone](c.md)')).toContain('blob/main/docs/notes/c.md');
    expect(render('[out](../../../x.md)')).not.toContain('href');
  });

  it('keeps in-page anchors and knows no ID format', () => {
    expect(render('[why](#why)')).toContain('href="#why"');
    expect(render('See D-001.')).not.toContain('<a');
  });
});

describe('paths and anchors', () => {
  it('resolves relative paths and GitHub heading slugs', () => {
    expect(resolvePath('a/b/c.md', '../d.md')).toBe('a/d.md');
    expect(resolvePath('c.md', '../d.md')).toBeNull();
    expect(slugOf('Set up: the API (v2)!')).toBe('set-up-the-api-v2');
  });
});
