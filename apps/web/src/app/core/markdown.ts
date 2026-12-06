import { marked } from 'marked';

marked.setOptions({ gfm: true, breaks: false });

/**
 * Renders a decision body. Links to sibling decision files (D-012-foo.md) and bare D-NNN mentions
 * become in-app links (data-ref), so the reader can walk the log without leaving the page.
 * Angular sanitizes the resulting HTML when bound with [innerHTML].
 */
export function renderDecisionMarkdown(body: string, knownIds: Set<string>, fileBase: string): string {
  const html = marked.parse(body, { async: false }) as string;
  const withLinks = html.replace(/<a href="([^"]+)"/g, (m, href: string) => {
    const ref = href.match(/(?:^|\/)(D-\d{2,})[^/]*\.md(?:#.*)?$/i)?.[1]?.toUpperCase();
    if (ref && knownIds.has(ref)) return `<a class="dref" href="#${ref}" data-ref="${ref}"`;
    if (/^https?:/i.test(href)) return `<a href="${href}" target="_blank" rel="noopener"`;
    if (href.startsWith('#')) return m;
    return `<a href="${fileBase}/${href}" target="_blank" rel="noopener"`;
  });
  // Bare D-NNN mentions in text (not inside tags or existing links).
  return withLinks.replace(/(<a\b[^>]*>[\s\S]*?<\/a>|<code>[\s\S]*?<\/code>)|\b(D-\d{3,})\b(?![^<]*>)/g, (m, skip: string, id: string) =>
    skip ? skip : knownIds.has(id) ? `<a class="dref" href="#${id}" data-ref="${id}">${id}</a>` : m,
  );
}
