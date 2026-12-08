import { Marked, Renderer, type Tokens } from 'marked';

/**
 * Renders a document's Markdown. Docs come from repositories anyone may control, so the text is
 * untrusted (D-017):
 * - raw HTML in the markdown is dropped (shown as text), never rendered;
 * - images never load (no tracking pixels, no IP leak to whoever wrote the doc); only their alt text shows;
 * - links are kept only for http(s), in-page anchors and repo-relative paths; anything else
 *   (javascript:, data:, vbscript:…) becomes plain text. External links open with noopener/noreferrer.
 * A relative link to a Markdown file Lens shows opens inside Lens (class "mdref", href "?path=…"); other
 * relative links open the file on GitHub. Nothing here knows a layout or an ID format (D-033).
 * Angular's sanitizer still runs on top when the result is bound with [innerHTML].
 */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface MarkdownContext {
  /** The document's own path, to resolve relative links. */
  path: string;
  /** The repository's blob URL on its default branch, e.g. https://github.com/o/r/blob/main. */
  blobBase: string;
  /** Markdown files Lens shows in the repository. */
  mdPaths: ReadonlySet<string>;
}

/** Resolves a relative link against a file's folder; null when it leaves the repository. */
export function resolvePath(from: string, href: string): string | null {
  const parts = from.split('/').slice(0, -1);
  for (const seg of href.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(seg);
  }
  return parts.join('/');
}

/** GitHub's heading anchor: lower case, punctuation dropped, spaces to dashes. */
export function slugOf(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s/g, '-');
}

export function renderMarkdown(body: string, ctx: MarkdownContext): string {
  const renderer = new Renderer();
  renderer.html = ({ text }: Tokens.HTML | Tokens.Tag) => esc(text);
  renderer.image = ({ text }: Tokens.Image) => (text ? `<span class="img-alt">[image: ${esc(text)}]</span>` : '');
  renderer.link = function (this: Renderer, { href, tokens }: Tokens.Link) {
    const label = this.parser.parseInline(tokens);
    const h = href.trim();
    if (/^https?:\/\//i.test(h)) return `<a href="${esc(h)}" target="_blank" rel="noopener noreferrer nofollow">${label}</a>`;
    if (h.startsWith('#')) return `<a href="${esc(h)}">${label}</a>`;
    if (/^[a-z][a-z0-9+.-]*:/i.test(h) || h.startsWith('//')) return label; // any other scheme is dropped
    const [target, anchor] = h.split('#');
    let decoded: string;
    try {
      decoded = decodeURIComponent(target);
    } catch {
      return label;
    }
    const path = decoded.startsWith('/') ? decoded.slice(1) : resolvePath(ctx.path, decoded);
    if (!path) return label;
    if (ctx.mdPaths.has(path)) return `<a class="mdref" href="?path=${encodeURIComponent(path)}${anchor ? '#' + esc(anchor) : ''}">${label}</a>`;
    if (!ctx.blobBase.startsWith('https://github.com/')) return label;
    return `<a href="${esc(`${ctx.blobBase}/${path.split('/').map(encodeURIComponent).join('/')}`)}" target="_blank" rel="noopener noreferrer nofollow">${label}</a>`;
  };
  return new Marked({ gfm: true, breaks: false, renderer }).parse(body, { async: false }) as string;
}
