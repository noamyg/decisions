import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Decision, STATUSES } from '../../core/models';
import { RepoStore } from '../../core/repo-store';
import { statusMeta } from '../../core/status';
import { Icon } from '../../shared/icon';
import { countByStatus } from '../../shared/status-bar';
import { StatusPill } from '../../shared/status-pill';
import { DecisionDetail } from './decision-detail';
import { RepoOverview } from './repo-overview';

@Component({
  selector: 'app-repo-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, StatusPill, DecisionDetail, RepoOverview],
  templateUrl: './repo-page.html',
  styleUrl: './repo-page.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class RepoPage {
  private readonly store = inject(RepoStore);
  private readonly router = inject(Router);

  /** Route params, bound by withComponentInputBinding. */
  readonly repo = input.required<string>();
  readonly id = input<string | undefined>();

  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>('searchBox');
  private readonly listEl = viewChild<ElementRef<HTMLElement>>('list');

  protected readonly scan = computed(() => this.store.scan(this.repo())());
  protected readonly result = computed(() => this.scan().result);
  protected readonly all = computed<Decision[]>(() => {
    const r = this.result();
    return r?.state === 'ok' ? r.decisions : [];
  });

  protected readonly query = signal('');
  protected readonly statusFilter = signal<Set<string>>(new Set());
  protected readonly tagFilter = signal<string | null>(null);
  protected readonly sortDesc = signal(true);

  protected readonly counts = computed(() => countByStatus(this.all()));
  protected readonly statusChips = computed(() => {
    const c = this.counts();
    return [...STATUSES, ...Object.keys(c).filter((k) => !(STATUSES as readonly string[]).includes(k))]
      .filter((s) => c[s])
      .map((s) => ({ status: s, count: c[s], color: statusMeta(s).color }));
  });
  protected readonly tags = computed(() => {
    const m = new Map<string, number>();
    for (const d of this.all()) for (const t of d.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14);
  });

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const sf = this.statusFilter();
    const tf = this.tagFilter();
    const list = this.all().filter(
      (d) =>
        (!sf.size || sf.has(d.status)) &&
        (!tf || d.tags.includes(tf)) &&
        (!q || d.id.toLowerCase().includes(q) || d.title.toLowerCase().includes(q) || d.tags.some((t) => t.toLowerCase().includes(q)) || d.body.toLowerCase().includes(q)),
    );
    return this.sortDesc() ? [...list].reverse() : list;
  });

  protected readonly selected = computed(() => this.all().find((d) => d.id === this.id()) ?? null);

  constructor() {
    // Keep the selected row in view when navigating with the keyboard or via links.
    effect(() => {
      const id = this.id();
      const el = this.listEl()?.nativeElement;
      if (!id || !el) return;
      queueMicrotask(() => el.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    });
  }

  protected toggleStatus(s: string) {
    this.statusFilter.update((set) => {
      const next = new Set(set);
      next.has(s) ? next.delete(s) : next.add(s);
      return next;
    });
  }

  protected clearFilters() {
    this.statusFilter.set(new Set());
    this.tagFilter.set(null);
    this.query.set('');
  }

  protected refresh() {
    this.store.refresh(this.repo());
  }

  protected onKey(e: KeyboardEvent) {
    const target = e.target as HTMLElement;
    const typing = /INPUT|TEXTAREA|SELECT/.test(target.tagName) || target.isContentEditable;
    if (e.key === '/' && !typing) {
      e.preventDefault();
      this.searchBox()?.nativeElement.focus();
      return;
    }
    if (e.key === 'Escape' && typing) {
      (target as HTMLInputElement).blur();
      return;
    }
    if (typing || document.querySelector('dialog[open]')) return;
    if (e.key === 'j' || e.key === 'k' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const list = this.filtered();
      if (!list.length) return;
      e.preventDefault();
      const i = list.findIndex((d) => d.id === this.id());
      const next = e.key === 'j' || e.key === 'ArrowDown' ? Math.min(list.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1);
      this.router.navigate(['/r', this.repo(), list[next].id]);
    }
    if (e.key === 'Escape' && this.id()) this.router.navigate(['/r', this.repo()]);
  }
}
