import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, linkedSignal, output, untracked } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TreeFile, TreeFolder, TreeNode } from '../../core/models';
import { Badges } from '../../shared/badges';
import { Icon } from '../../shared/icon';

interface Row {
  node: TreeNode;
  depth: number;
  open?: boolean;
}

/** Every file under a folder, depth first. */
export function filesOf(f: TreeFolder): TreeFile[] {
  return f.children.flatMap((n) => (n.type === 'folder' ? filesOf(n) : [n]));
}

/** A file matches when every word of the query is in its title, key or path. */
export function matchesQuery(f: TreeFile, query: string): boolean {
  const hay = `${f.title ?? ''} ${f.key ?? ''} ${f.path}`.toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

/**
 * The project tree (D-037): Markdown files in their folders, classified by LENS.md, with each item's declared
 * title and badges and any waiting Lens pull request. With a query, it becomes a flat list of matches.
 * Keyboard (Split Pane, page-patterns #8): ↑ ↓ move the selection, → opens a folder, ← closes it or moves to its
 * parent, Enter moves focus to the document.
 */
@Component({
  selector: 'app-project-tree',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Badges, Icon],
  host: { '(keydown)': 'onKey($event)' },
  template: `
    <ul class="tree" role="tree" [attr.aria-label]="label()">
      @for (r of rows(); track r.node.path) {
        @if (r.node.type === 'folder') {
          <li role="treeitem" [attr.aria-expanded]="r.open" [attr.aria-level]="r.depth + 1">
            <button class="node folder" [style.padding-left.px]="12 + r.depth * 16" (click)="toggle(r.node.path)" [attr.data-path]="r.node.path" [attr.data-folder]="1" tabindex="-1">
              <app-icon name="chevron" [size]="14" class="chev" [class.open]="r.open" />
              <span class="fname">{{ r.node.name }}</span>
              <span class="n small">{{ count(r.node) }}</span>
            </button>
          </li>
        } @else {
          @let f = asFile(r.node);
          <li role="treeitem" [attr.aria-level]="r.depth + 1" [attr.aria-selected]="f.path === selected()">
            <a class="node file" [class.active]="f.path === selected()" [class.undeclared]="f.kind === 'undeclared'" [style.padding-left.px]="12 + r.depth * 16 + (query() ? 0 : 18)"
               [routerLink]="[]" [queryParams]="{ path: f.path }" [attr.data-path]="f.path" [attr.aria-current]="f.path === selected() ? 'page' : null"
               [attr.tabindex]="f.path === focusPath() ? 0 : -1">
              <span class="title">{{ f.title || f.name }}</span>
              @if (query() || f.title) { <span class="sub small mono">{{ query() ? f.path : f.name }}</span> }
              @if (f.badges?.length || f.pending?.length || f.kind !== 'item') {
                <span class="meta">
                  @if (f.badges?.length) { <app-badges [badges]="f.badges!" /> }
                  @else if (f.kind === 'document' && (f.label || f.role)) { <span class="small kind">{{ f.label || f.role }}</span> }
                  @else if (f.kind === 'undeclared') { <span class="small kind">Undeclared</span> }
                  @for (n of f.pending ?? []; track n) { <span class="small pr">PR #{{ n }} open</span> }
                </span>
              }
            </a>
          </li>
        }
      } @empty {
        <li class="none">
          @if (query()) {
            <p class="small">No file matches “{{ query() }}”. Try fewer words or part of a path.</p>
            <button class="btn btn-light btn-sm" (click)="clearQuery.emit()">Clear search</button>
          } @else {
            <p class="small">No Markdown files here.</p>
          }
        </li>
      }
    </ul>`,
  styles: `
    :host { display: block; }
    .tree { list-style: none; margin: 0; padding: 4px 0; }
    .node { display: flex; flex-wrap: wrap; align-items: center; column-gap: 8px; row-gap: 4px; width: 100%; min-height: var(--hit); padding: 8px 12px; border: 0; border-left: 5px solid transparent; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
    .node:hover { background: var(--lilac-wash); }
    .node:focus-visible { outline: 3px solid var(--blue); outline-offset: -3px; }
    .folder { font-size: var(--text-sm); font-weight: 600; }
    .chev { color: var(--muted); transition: transform var(--t-1) var(--ease-out); }
    .chev.open { transform: rotate(90deg); }
    .fname { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .n { color: var(--muted); font-weight: 400; font-variant-numeric: tabular-nums; }
    .file.active { background: var(--lilac-soft); border-left-color: var(--ink); }
    .title { flex: 1 1 100%; min-width: 0; font-size: var(--text-sm); font-weight: 500; line-height: 1.35; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
    .file.active .title { font-weight: 600; }
    .file.undeclared .title { color: var(--muted); }
    .sub { flex: 1 1 100%; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
    .kind { color: var(--muted); }
    .pr { font-weight: 600; color: var(--ink); }
    .none { padding: 16px; display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
    .none p { margin: 0; color: var(--muted); }
    @media (prefers-reduced-motion: reduce) { .chev { transition: none; } }
  `,
})
export class ProjectTree {
  readonly tree = input.required<TreeFolder>();
  readonly selected = input<string | null>(null);
  readonly query = input('');
  readonly label = input('Project files');
  /** Enter on a file: the page moves focus to the document. */
  readonly enter = output<string>();
  /** The filtered-empty state's Clear search. */
  readonly clearQuery = output<void>();
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  constructor(private readonly el: ElementRef<HTMLElement>) {
    // Keep the selected file in view when it changes (a link, the keyboard or the back button).
    effect(() => {
      const p = this.selected();
      if (p) untracked(() => this.reveal(p));
      if (p) queueMicrotask(() => this.el.nativeElement.querySelector<HTMLElement>(`a[data-path="${CSS.escape(p)}"]`)?.scrollIntoView({ block: 'nearest' }));
    });
  }

  /** Open folders: the selection's ancestors, plus the first level when nothing is selected. Resets with the tree. */
  protected readonly open = linkedSignal<TreeFolder, Set<string>>({
    source: this.tree,
    computation: (t) => {
      const s = new Set<string>();
      const sel = untracked(this.selected);
      if (sel) {
        const parts = sel.split('/');
        for (let i = 1; i < parts.length; i++) s.add(parts.slice(0, i).join('/'));
      } else for (const n of t.children) if (n.type === 'folder') s.add(n.path);
      return s;
    },
  });

  protected readonly rows = computed<Row[]>(() => {
    const q = this.query().trim();
    if (q) return filesOf(this.tree()).filter((f) => matchesQuery(f, q)).map((node) => ({ node, depth: 0 }));
    const out: Row[] = [];
    const open = this.open();
    const walk = (f: TreeFolder, depth: number) => {
      for (const n of f.children) {
        if (n.type === 'folder') {
          const isOpen = open.has(n.path);
          out.push({ node: n, depth, open: isOpen });
          if (isOpen) walk(n, depth + 1);
        } else out.push({ node: n, depth });
      }
    };
    walk(this.tree(), 0);
    return out;
  });

  /** The one row in the tab order: the selection, else the first file. */
  protected readonly focusPath = computed(() => {
    const files = this.rows().filter((r) => r.node.type === 'file');
    return files.find((r) => r.node.path === this.selected())?.node.path ?? files[0]?.node.path ?? null;
  });

  private readonly counts = computed(() => {
    const m = new Map<string, number>();
    const walk = (f: TreeFolder): number => {
      let n = 0;
      for (const c of f.children) n += c.type === 'folder' ? walk(c) : 1;
      m.set(f.path, n);
      return n;
    };
    walk(this.tree());
    return m;
  });

  protected count(f: TreeNode) {
    return this.counts().get(f.path) ?? 0;
  }

  protected asFile(n: TreeNode) {
    return n as TreeFile;
  }

  /** Opens the selection's folders when it changes from outside (a link in a document, say). */
  reveal(path: string) {
    const parts = path.split('/');
    this.open.update((s) => {
      const next = new Set(s);
      for (let i = 1; i < parts.length; i++) next.add(parts.slice(0, i).join('/'));
      return next;
    });
  }

  protected toggle(path: string, to?: boolean) {
    this.open.update((s) => {
      const next = new Set(s);
      if (to ?? !next.has(path)) next.add(path);
      else next.delete(path);
      return next;
    });
  }

  /** Focus the tree: the selected file, else the first row. */
  focus() {
    const root = this.el.nativeElement;
    (root.querySelector<HTMLElement>('a.active') ?? root.querySelector<HTMLElement>('.node'))?.focus();
  }

  protected onKey(e: KeyboardEvent) {
    const nodes = [...this.el.nativeElement.querySelectorAll<HTMLElement>('.node')];
    const cur = e.target as HTMLElement;
    const i = nodes.indexOf(cur);
    if (i < 0) return;
    const path = cur.dataset['path'] ?? '';
    const folder = !!cur.dataset['folder'];
    const go = (j: number) => {
      const n = nodes[Math.max(0, Math.min(nodes.length - 1, j))];
      n?.focus();
      // Arrows move the selection (Split Pane); replaceUrl keeps one history entry per visit, not per keystroke.
      const p = n?.dataset['path'];
      if (n && !n.dataset['folder'] && p && p !== this.selected()) void this.router.navigate([], { relativeTo: this.route, queryParams: { path: p }, replaceUrl: true });
    };
    switch (e.key) {
      case 'Enter':
        if (!folder) {
          e.preventDefault();
          if (path === this.selected()) this.enter.emit(path);
          else void this.router.navigate([], { relativeTo: this.route, queryParams: { path } }).then(() => this.enter.emit(path));
        }
        break;
      case 'ArrowDown':
      case 'j':
        e.preventDefault();
        go(i + 1);
        break;
      case 'ArrowUp':
      case 'k':
        e.preventDefault();
        go(i - 1);
        break;
      case 'Home':
        e.preventDefault();
        go(0);
        break;
      case 'End':
        e.preventDefault();
        go(nodes.length - 1);
        break;
      case 'ArrowRight':
        if (folder) {
          e.preventDefault();
          if (this.open().has(path)) go(i + 1);
          else this.toggle(path, true);
        }
        break;
      case 'ArrowLeft': {
        e.preventDefault();
        if (folder && this.open().has(path)) this.toggle(path, false);
        else {
          const parent = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
          nodes.find((n) => n.dataset['path'] === parent)?.focus();
        }
        break;
      }
    }
  }
}
