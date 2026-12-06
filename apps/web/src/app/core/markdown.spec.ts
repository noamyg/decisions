import { renderDecisionMarkdown } from './markdown';

const ids = new Set(['D-001', 'D-002']);
const base = 'https://github.com/noamyg/madlan/blob/main/docs/decisions';
const render = (md: string) => renderDecisionMarkdown(md, ids, base);

describe('renderDecisionMarkdown (untrusted decision text)', () => {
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
    expect(render('[x](https://example.com)')).toContain('rel="noopener noreferrer nofollow"');
  });

  it('turns decision references into in-app links', () => {
    expect(render('See [D-002](D-002-foo.md) and D-001.')).toContain('data-ref="D-002"');
    expect(render('See D-001.')).toContain('data-ref="D-001"');
    expect(render('[rel](../SPEC.md)')).toContain(`href="${base}/../SPEC.md"`);
  });
});
