import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { RepoStore } from '../../core/repo-store';
import { ErrorNote } from '../../shared/error-note';
import { Icon } from '../../shared/icon';
import { Widgets } from '../../shared/widgets';
import { ProposalPr } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { DocView } from './doc-view';
import { OnboardSheet } from './onboard-sheet';
import { ProposeSheet } from './propose-sheet';
import { ProjectTree, filesOf } from './project-tree';

/** Where Lens's own format guide lives, for repositories that are not onboarded yet. */
const FORMAT_URL = 'https://github.com/sdlc-experts/lens/blob/main/docs/LENS_FORMAT.md';

/**
 * Page pattern: Split Pane (page-patterns #8). Left, the project tree from LENS.md; right, the selected document
 * (D-037). The selection is the `path` query parameter, so every document has a link and the back button works.
 */
@Component({
  selector: 'app-repo-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, ErrorNote, Widgets, DocView, ProjectTree, ProposeSheet, OnboardSheet],
  templateUrl: './repo-page.html',
  styleUrl: './repo-page.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class RepoPage {
  private readonly store = inject(RepoStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Route and query parameters (withComponentInputBinding). */
  readonly owner = input.required<string>();
  readonly repo = input.required<string>();
  readonly path = input<string | undefined>();
  readonly onboard = input<string | undefined>();

  protected readonly full = computed(() => `${this.owner()}/${this.repo()}`);
  protected readonly formatUrl = FORMAT_URL;

  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>('searchBox');
  private readonly treeEl = viewChild(ProjectTree);
  private readonly sheet = viewChild(ProposeSheet);
  private readonly onboardSheet = viewChild(OnboardSheet);
  /** The landing card's Onboard opens the review once the repository has loaded, and only once. */
  private autoOpened = false;
  private readonly doc = viewChild(DocView);
  private readonly toast = inject(ToastService);

  protected readonly state = computed(() => this.store.tree(this.full())());
  protected readonly data = computed(() => this.state().data ?? null);
  protected readonly card = computed(() => this.store.card(this.full())());
  protected readonly query = signal('');

  protected readonly mdPaths = computed<ReadonlySet<string>>(() => new Set(this.data() ? filesOf(this.data()!.tree).map((f) => f.path) : []));
  protected readonly blobBase = computed(() => {
    const r = this.data()?.repo;
    return r ? `${r.url}/blob/${encodeURIComponent(r.defaultBranch)}` : '';
  });
  protected readonly crumbs = computed(() => (this.path() ?? '').split('/').filter(Boolean));
  protected readonly selectedFile = computed(() => (this.path() && this.mdPaths().has(this.path()!) ? this.path()! : null));
  protected readonly canCreate = computed(() => !!this.data()?.repo.valid);
  protected readonly newFileDir = computed(() => {
    const p = this.selectedFile();
    return p && p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
  });

  constructor() {
    effect(() => {
      const d = this.data();
      const sheet = this.onboardSheet();
      if (this.autoOpened || !this.onboard() || !d || !sheet || d.repo.onboarded || !d.repo.agentDocs.length) return;
      this.autoOpened = true;
      queueMicrotask(() => sheet.open());
    });
  }

  protected refresh() {
    this.store.refreshTree(this.full());
  }

  protected onProposed() {
    this.store.refreshTree(this.full());
  }

  protected onCreated(pr: ProposalPr) {
    this.toast.show({ kind: 'success', title: `Pull request #${pr.number} opened`, body: pr.files.join(', '), link: { href: pr.url, label: 'Open pull request on GitHub' } });
    this.store.refreshTree(this.full());
  }

  /** Enter in the tree: focus moves to the document (Split Pane), once it has loaded. */
  protected focusDoc() {
    this.doc()?.focusWhenLoaded();
  }

  protected openOnboard(trigger?: HTMLElement) {
    this.onboardSheet()?.open(trigger ?? null);
  }

  protected newFile(trigger: HTMLElement) {
    this.sheet()?.open('create', null, { dir: this.newFileDir(), returnFocus: trigger });
  }

  protected onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    const typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable;
    if (document.querySelector('dialog[open]')) return;
    if (e.key === '/' && !typing) {
      e.preventDefault();
      this.searchBox()?.nativeElement.focus();
    } else if (e.key === 'Escape' && typing && t === this.searchBox()?.nativeElement && this.query()) {
      this.query.set('');
    } else if (e.key === 'Escape' && !typing && this.path()) {
      void this.router.navigate([], { relativeTo: this.route, queryParams: { path: null } });
    } else if (e.key === 'ArrowDown' && t === this.searchBox()?.nativeElement) {
      e.preventDefault();
      this.treeEl()?.focus();
    }
  }
}
