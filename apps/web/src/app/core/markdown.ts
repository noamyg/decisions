import { Marked, Renderer, type Tokens } from 'marked';

/**
 * Renders a decision body. Decision files come from repositories anyone may control, so the text is
 * untrusted (D-017):
 * - raw HTML in the markdown is dropped (shown as text), never rendered;
 * - images never load (no tracking pixels, no IP leak to whoever wrote the log); only their alt text shows;
 * - links are kept only for http(s), in-log decision references and repo-relative paths; anything else
 *   (javascript:, data:, vbscript:…) becomes plain text. External links open with noopener/noreferrer.
 * Angular's sanitizer still runs on top when the result is bound with [innerHTML].
 */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderDecisionMarkdown(body: string, knownIds: Set<string>, fileBase: string): string {
  const renderer = new Renderer();
  renderer.html = ({ text }: Tokens.HTML | Tokens.Tag) => esc(text);
  renderer.image = ({ text }: Tokens.Image) => (text ? `<span class="img-alt">[image: ${esc(text)}]</span>` : '');
  renderer.link = function (this: Renderer, { href, tokens }: Tokens.Link) {
    const label = this.parser.parseInline(tokens);
    const h = href.trim();
    const ref = h.match(/(?:^|\/)(D-\d{2,})[^/]*\.md(?:#.*)?$/i)?.[1]?.toUpperCase();
    if (ref && knownIds.has(ref)) return `<a class="dref" href="#${ref}" data-ref="${ref}">${label}</a>`;
    if (/^https?:\/\//i.test(h)) return `<a href="${esc(h)}" target="_blank" rel="noopener noreferrer nofollow">${label}</a>`;
    if (h.startsWith('#')) return `<a href="${esc(h)}">${label}</a>`;
    // Repo-relative path (no scheme at all): resolve against the file's folder on GitHub.
    if (!/^[a-z][a-z0-9+.-]*:/i.test(h) && !h.startsWith('//') && fileBase.startsWith('https://github.com/'))
      return `<a href="${esc(`${fileBase}/${h}`)}" target="_blank" rel="noopener noreferrer nofollow">${label}</a>`;
    return label;
  };
  const html = new Marked({ gfm: true, breaks: false, renderer }).parse(body, { async: false }) as string;
  // Bare D-NNN mentions in text (not inside tags, links or code) become in-app links.
  return html.replace(/(<a\b[^>]*>[\s\S]*?<\/a>|<code>[\s\S]*?<\/code>)|\b(D-\d{3,})\b(?![^<]*>)/g, (m, skip: string, id: string) =>
    skip ? skip : knownIds.has(id) ? `<a class="dref" href="#${id}" data-ref="${id}">${id}</a>` : m,
  );
}
