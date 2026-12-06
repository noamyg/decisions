import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ApiService, errorMessage } from '../../core/api.service';
import { RepoList } from '../../core/models';
import { RepoStore } from '../../core/repo-store';
import { Icon } from '../../shared/icon';
import { RepoCard } from './repo-card';

type Filter = 'all' | 'logs';

@Component({
  selector: 'app-repos-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RepoCard, Icon],
  templateUrl: './repos-page.html',
  styleUrl: './repos-page.scss',
})
export class ReposPage {
  private readonly api = inject(ApiService);
  private readonly store = inject(RepoStore);

  protected readonly list = signal<RepoList | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly Math = Math;
  protected readonly filter = signal<Filter>('all');
  protected readonly query = signal('');

  constructor() {
    this.load();
  }

  protected load() {
    this.error.set(null);
    this.api.repos().then((l) => this.list.set(l)).catch((e) => this.error.set(errorMessage(e)));
  }

  private readonly scans = computed(() => (this.list()?.repos ?? []).filter((r) => r.appAccess).map((r) => this.store.scan(r.name)()));
  protected readonly scanning = computed(() => this.scans().some((s) => s.loading));
  protected readonly withLogs = computed(() => new Set(this.scans().filter((s) => s.result?.state === 'ok').map((s) => s.result!.repo.split('/')[1])));
  protected readonly totals = computed(() => {
    let decisions = 0, active = 0, superseded = 0;
    for (const s of this.scans()) {
      if (s.result?.state !== 'ok') continue;
      for (const d of s.result.decisions) {
        decisions++;
        if (['Decided', 'Proposed', 'Open'].includes(d.status)) active++;
        if (d.status === 'Superseded') superseded++;
      }
    }
    return { decisions, active, superseded, repos: this.withLogs().size };
  });

  protected readonly repos = computed(() => {
    const q = this.query().trim().toLowerCase();
    const logs = this.withLogs();
    return (this.list()?.repos ?? [])
      .filter((r) => this.filter() === 'all' || logs.has(r.name))
      .filter((r) => !q || r.name.toLowerCase().includes(q) || (r.description ?? '').toLowerCase().includes(q))
      .sort((a, b) => Number(logs.has(b.name)) - Number(logs.has(a.name)) || Number(b.appAccess) - Number(a.appAccess) || b.pushedAt.localeCompare(a.pushedAt));
  });
}
