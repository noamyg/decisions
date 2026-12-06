import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService, UiError, toUiError } from '../../core/api.service';
import { renderDecisionMarkdown } from '../../core/markdown';
import { Analysis, Conflicts, Decision, ScanResult, StatusPr } from '../../core/models';
import { PendingChanges } from '../../core/repo-store';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../shared/icon';
import { StatusPill } from '../../shared/status-pill';
import { ErrorNote } from '../../shared/error-note';
import { AnalysisPanel } from './analysis-panel';
import { ConflictsPanel } from './conflicts-panel';
import { Lineage } from './lineage';
import { StatusDialog } from './status-dialog';

type Loadable<T> = { state: 'idle' } | { state: 'loading' } | { state: 'done'; data: T } | { state: 'error'; error: UiError };

@Component({
  selector: 'app-decision-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, StatusPill, ErrorNote, Lineage, AnalysisPanel, ConflictsPanel, StatusDialog],
  templateUrl: './decision-detail.html',
  styleUrl: './decision-detail.scss',
})
export class DecisionDetail {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly pending = inject(PendingChanges);

  readonly decision = input.required<Decision>();
  readonly all = input.required<Decision[]>();
  readonly repo = input.required<string>();
  readonly result = input.required<ScanResult>();

  private readonly dialog = viewChild.required(StatusDialog);

  /** Resets whenever another decision is shown. */
  protected readonly analysis = linkedSignal<string, Loadable<Analysis>>({ source: () => this.decision().id, computation: () => ({ state: 'idle' }) });
  /** Conflicts are found only when asked for, after the analysis (D-029). Also resets with the decision. */
  protected readonly conflicts = linkedSignal<string, Loadable<Conflicts>>({ source: () => this.decision().id, computation: () => ({ state: 'idle' }) });

  private readonly byId = computed(() => new Map(this.all().map((d) => [d.id, d])));
  protected readonly successors = computed(() => this.decision().supersededBy.map((id) => this.byId().get(id) ?? { id, title: 'Not in this log', status: '?' }));
  protected readonly predecessors = computed(() => this.decision().supersedes.map((id) => this.byId().get(id) ?? { id, title: 'Not in this log', status: '?' }));
  protected readonly referencedBy = computed(() => {
    const id = this.decision().id;
    const re = new RegExp(`\\b${id}\\b`);
    return this.all().filter((d) => d.id !== id && !d.supersedes.includes(id) && !d.supersededBy.includes(id) && re.test(d.body)).slice(0, 12);
  });
  protected readonly indexPath = computed(() => {
    const r = this.result();
    if (r.state !== 'ok') return null;
    return r.sources.find((s) => this.decision().path.startsWith(s.dir + '/'))?.indexPath ?? null;
  });
  protected readonly html = computed(() => {
    const d = this.decision();
    const r = this.result();
    const base = r.state === 'ok' ? `https://github.com/${r.repo}/blob/${r.branch}/${d.path.slice(0, d.path.lastIndexOf('/'))}` : '';
    return renderDecisionMarkdown(d.body, new Set(this.byId().keys()), base);
  });
  protected readonly tagLine = computed(() => this.decision().tags.map((t) => '#' + t).join(' '));
  /**
   * Status PRs waiting for this decision. GitHub's open PRs (in the scan) are the record, so they survive a reload.
   * A PR opened a moment ago in this session is shown too, until the next scan lists it or the status has changed.
   */
  protected readonly pendingChanges = computed(() => {
    const d = this.decision();
    const r = this.result();
    const fromScan = (r.state === 'ok' ? (r.pending ?? []) : []).filter((p) => p.id === d.id);
    this.pending.all();
    const mine = this.pending.get(this.repo(), d.id);
    const extra = mine && mine.to !== d.status && !fromScan.some((p) => p.number === mine.number) ? [mine] : [];
    return [...extra, ...fromScan].filter((p) => p.to !== d.status);
  });

  protected async analyze() {
    const id = this.decision().id;
    this.analysis.set({ state: 'loading' });
    try {
      const data = await this.api.analyze(this.repo(), id);
      if (this.decision().id === id) this.analysis.set({ state: 'done', data });
    } catch (e) {
      if (this.decision().id === id) this.analysis.set({ state: 'error', error: toUiError(e, 'the analysis') });
    }
  }

  protected async findConflicts() {
    const id = this.decision().id;
    this.conflicts.set({ state: 'loading' });
    try {
      const data = await this.api.conflicts(this.repo(), id);
      if (this.decision().id === id) this.conflicts.set({ state: 'done', data });
    } catch (e) {
      if (this.decision().id === id) this.conflicts.set({ state: 'error', error: toUiError(e, 'the conflict search') });
    }
  }

  protected openStatus() {
    this.dialog().open();
  }

  protected onCreated(e: { to: string; pr: StatusPr }) {
    const d = this.decision();
    this.pending.add(this.repo(), d.id, { to: e.to, url: e.pr.url, number: e.pr.number });
    this.toast.show({ kind: 'success', title: `PR #${e.pr.number} opened`, body: `${d.id}: ${d.status} → ${e.to}`, link: { href: e.pr.url, label: 'Open pull request on GitHub' } });
  }

  /** In-app navigation for D-NNN links inside the rendered markdown. */
  protected onBodyClick(e: MouseEvent) {
    // Angular's sanitizer strips data-* attributes from [innerHTML], so the id is read from the "#D-NNN" href.
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.dref');
    const id = a?.getAttribute('href')?.match(/^#(D-\d{2,})$/)?.[1];
    if (!id) return;
    e.preventDefault();
    this.router.navigate(['/r/' + this.repo(), id]);
  }
}
