import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { SearchHit, highlight, searchDecisions } from '../../core/decision-search';
import { Decision, STATUSES } from '../../core/models';
import { RepoStore } from '../../core/repo-store';
import { statusMeta } from '../../core/status';
import { ErrorNote } from '../../shared/error-note';
import { Icon } from '../../shared/icon';
import { StatusPill } from '../../shared/status-pill';
import { countByStatus } from '../../shared/status-bar';
import { DecisionDetail } from './decision-detail';
import { RepoOverview } from './repo-overview';

/** Page pattern: Split Pane (page-patterns #8): compact list left, record detail right. */
@Component({
  selector: 'app-repo-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, StatusPill, ErrorNote, DecisionDetail, RepoOverview],
  templateUrl: './repo-page.html',
  styleUrl: './repo-page.scss',
  host: { '(document:keydown)': 'onKey($event)', '(document:click)': 'onDocClick($event)' },
})
export class RepoPage {
  private readonly store = inject(RepoStore);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  /** Route params (withComponentInputBinding). */
  readonly owner = input.required<string>();
  readonly repo = input.required<string>();
  /** "owner/repo": the key for the API, the store and child links (D-016). */
  protected readonly full = computed(() => `${this.owner()}/${this.repo()}`);
  readonly id = input<string | undefined>();

  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>('searchBox');
  private readonly listEl = viewChild<ElementRef<HTMLElement>>('list');
  private readonly filtersBtn = viewChild<ElementRef<HTMLButtonElement>>('filtersBtn');
  private readonly filtersPanel = viewChild<ElementRef<HTMLElement>>('filtersPanel');
  private readonly detailEl = viewChild<ElementRef<HTMLElement>>('detail');

  protected readonly scan = computed(() => this.store.scan(this.full())());
  protected readonly result = computed(() => this.scan().result);
  /** Decision id → the status an open pull request would give it (the newest PR wins). */
  protected readonly pendingTo = computed(() => {
    const r = this.result();
    const byId = new Map(r?.state === 'ok' ? r.decisions.map((d) => [d.id, d.status]) : []);
    const out = new Map<string, string>();
    for (const p of r?.state === 'ok' ? (r.pending ?? []) : []) if (!out.has(p.id) && byId.get(p.id) !== p.to) out.set(p.id, p.to);
    return out;
  });
  protected readonly all = computed<Decision[]>(() => {
    const r = this.result();
    return r?.state === 'ok' ? r.decisions : [];
  });

  protected readonly query = signal('');
  protected readonly statusFilter = signal<Set<string>>(new Set());
  protected readonly tagFilter = signal<Set<string>>(new Set());
  protected readonly filtersOpen = signal(false);

  protected readonly counts = computed(() => countByStatus(this.all()));
  protected readonly statusOptions = computed(() => {
    const c = this.counts();
    return [...STATUSES, ...Object.keys(c).filter((k) => !(STATUSES as readonly string[]).includes(k))]
      .filter((s) => c[s])
      .map((s) => ({ status: s, count: c[s], color: statusMeta(s).color }));
  });
  protected readonly tagOptions = computed(() => {
    const m = new Map<string, number>();
    for (const d of this.all()) for (const t of d.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  });
  protected readonly activeFilterCount = computed(() => this.statusFilter().size + this.tagFilter().size);

  /** Ranked search (core/decision-search): IDs, every word in any order, prefixes, small typos, "phrases". */
  protected readonly search = computed(() => (this.query().trim() ? searchDecisions(this.all(), this.query()) : null));
  /** For an ID-only query, decisions that merely mention the ID stay hidden until asked for. Resets on a new query. */
  protected readonly showMentions = linkedSignal({ source: this.query, computation: () => false });
  private readonly hits = computed(() => {
    const s = this.search();
    if (!s) return new Map<string, SearchHit>();
    return new Map([...s.hits, ...(this.showMentions() ? s.mentions : [])].map((h) => [h.decision.id, h]));
  });
  protected readonly hiddenMentions = computed(() => {
    const s = this.search();
    return s?.idQuery && !this.showMentions() ? s.mentions.length : 0;
  });
  protected readonly ranked = computed(() => !!this.search());

  /** Without a query: newest first. With one: best match first. Status and tag filters apply to both. */
  protected readonly filtered = computed(() => {
    const sf = this.statusFilter();
    const tf = this.tagFilter();
    const keep = (d: Decision) => (!sf.size || sf.has(d.status)) && (!tf.size || d.tags.some((t) => tf.has(t)));
    if (!this.search()) return this.all().filter(keep).reverse();
    return [...this.hits().values()].map((h) => h.decision).filter(keep);
  });

  protected titleParts(d: Decision) {
    return highlight(d.title, this.hits().get(d.id)?.terms ?? []);
  }

  protected snippetParts(d: Decision) {
    const h = this.hits().get(d.id);
    return h?.snippet ? highlight(h.snippet, h.terms) : null;
  }

  protected readonly selected = computed(() => this.all().find((d) => d.id === this.id()) ?? null);

  protected readonly summary = computed(() => {
    const r = this.result();
    if (r?.state !== 'ok') return '';
    const dirs = r.sources.map((s) => s.dir).join(', ');
    return `${r.decisions.length} decisions in ${dirs} on ${r.branch}.`;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      const el = this.listEl()?.nativeElement;
      if (!id || !el) return;
      queueMicrotask(() => el.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' }));
    });
  }

  protected toggle(set: 'status' | 'tag', value: string) {
    const sig = set === 'status' ? this.statusFilter : this.tagFilter;
    sig.update((s) => {
      const next = new Set(s);
      next.has(value) ? next.delete(value) : next.add(value);
      return next;
    });
  }

  protected clearFilters() {
    this.statusFilter.set(new Set());
    this.tagFilter.set(new Set());
    this.query.set('');
  }

  protected toggleFilters() {
    const open = !this.filtersOpen();
    this.filtersOpen.set(open);
    if (open) afterNextRender(() => this.filtersPanel()?.nativeElement.querySelector<HTMLInputElement>('input')?.focus(), { injector: this.injector });
  }

  private closeFilters(restoreFocus: boolean) {
    if (!this.filtersOpen()) return;
    this.filtersOpen.set(false);
    if (restoreFocus) this.filtersBtn()?.nativeElement.focus();
  }

  protected onDocClick(e: MouseEvent) {
    const t = e.target as Node;
    if (this.filtersOpen() && !this.filtersPanel()?.nativeElement.contains(t) && !this.filtersBtn()?.nativeElement.contains(t)) this.closeFilters(false);
  }

  protected refresh() {
    this.store.refresh(this.full());
  }

  protected onKey(e: KeyboardEvent) {
    const target = e.target as HTMLElement;
    const typing = /INPUT|TEXTAREA|SELECT/.test(target.tagName) && (target as HTMLInputElement).type !== 'checkbox';
    if (e.key === 'Escape' && this.filtersOpen()) {
      this.closeFilters(true);
      return;
    }
    if (e.key === '/' && !typing) {
      e.preventDefault();
      this.searchBox()?.nativeElement.focus();
      return;
    }
    if (typing || this.filtersOpen() || document.querySelector('dialog[open]')) return;
    const inList = !!this.listEl()?.nativeElement.contains(target) || target === document.body;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'j' || e.key === 'k') && inList) {
      const list = this.filtered();
      if (!list.length) return;
      e.preventDefault();
      const i = list.findIndex((d) => d.id === this.id());
      const down = e.key === 'ArrowDown' || e.key === 'j';
      const next = list[down ? Math.min(list.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1)];
      this.router.navigate(['/r/' + this.full(), next.id]).then(() => this.listEl()?.nativeElement.querySelector<HTMLElement>(`[data-id="${next.id}"]`)?.focus());
    } else if (e.key === 'Enter' && inList && this.id() && target.dataset['id'] === this.id()) {
      // Enter on the selected row moves focus into the detail pane.
      e.preventDefault();
      this.detailEl()?.nativeElement.querySelector<HTMLElement>('h2')?.focus();
    } else if (e.key === 'Escape' && this.id()) {
      this.router.navigate(['/r/' + this.full()]);
    }
  }
}
