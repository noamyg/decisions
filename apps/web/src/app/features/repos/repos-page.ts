import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, UiError, toUiError } from '../../core/api.service';
import { Decision, RepoList, RepoSummary } from '../../core/models';
import { RepoStore, ScanState } from '../../core/repo-store';
import { ErrorNote } from '../../shared/error-note';
import { Icon } from '../../shared/icon';
import { StatusBar, countByStatus } from '../../shared/status-bar';
import { relativeTime } from '../../shared/time';

type Show = 'all' | 'logs' | 'none' | 'no-access';
type SortKey = 'decisions' | 'name' | 'pushed';

interface Row {
  repo: RepoSummary;
  scan: ScanState | null;
  decisions: Decision[];
  active: number;
  latest: string;
  counts: Record<string, number>;
  pushed: string;
}

const PAGE = 25;
const ACTIVE = ['Decided', 'Proposed', 'Open'];

/** Page pattern: List / Index (page-patterns #1). */
@Component({
  selector: 'app-repos-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, StatusBar, ErrorNote],
  templateUrl: './repos-page.html',
  styleUrl: './repos-page.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class ReposPage {
  private readonly api = inject(ApiService);
  private readonly store = inject(RepoStore);
  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>('searchBox');

  protected readonly list = signal<RepoList | null>(null);
  protected readonly error = signal<UiError | null>(null);
  protected readonly query = signal('');
  protected readonly show = signal<Show>('all');
  /** 'all' or an account login (D-016). */
  protected readonly owner = signal('all');
  protected readonly owners = computed(() => this.list()?.owners ?? []);
  protected readonly me = computed(() => this.owners().find((o) => o.type === 'user')?.login ?? '');
  protected readonly sort = signal<SortKey>('decisions');
  protected readonly page = signal(0);

  constructor() {
    this.load();
  }

  protected load() {
    this.error.set(null);
    this.api.repos().then((l) => this.list.set(l)).catch((e) => this.error.set(toUiError(e, 'your repositories')));
  }

  private readonly rows = computed<Row[]>(() =>
    (this.list()?.repos ?? []).map((repo) => {
      const scan = repo.appAccess ? this.store.scan(repo.fullName)() : null;
      const decisions = scan?.result?.state === 'ok' ? scan.result.decisions : [];
      return {
        repo,
        scan,
        decisions,
        active: decisions.filter((d) => ACTIVE.includes(d.status)).length,
        latest: decisions.reduce((m, d) => (d.date && d.date > m ? d.date : m), ''),
        counts: countByStatus(decisions),
        pushed: relativeTime(repo.pushedAt),
      };
    }),
  );

  protected readonly scanning = computed(() => this.rows().some((r) => r.scan?.loading));

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const show = this.show();
    const sort = this.sort();
    return this.rows()
      .filter((r) => this.owner() === 'all' || r.repo.owner.toLowerCase() === this.owner().toLowerCase())
      .filter((r) => !q || r.repo.fullName.toLowerCase().includes(q) || (r.repo.description ?? '').toLowerCase().includes(q))
      .filter((r) => {
        if (show === 'logs') return r.decisions.length > 0;
        if (show === 'none') return r.repo.appAccess && r.scan?.result?.state === 'empty';
        if (show === 'no-access') return !r.repo.appAccess;
        return true;
      })
      .sort((a, b) =>
        sort === 'name'
          ? a.repo.name.localeCompare(b.repo.name)
          : sort === 'pushed'
            ? b.repo.pushedAt.localeCompare(a.repo.pushedAt)
            : b.decisions.length - a.decisions.length || b.repo.pushedAt.localeCompare(a.repo.pushedAt),
      );
  });

  protected readonly pageRows = computed(() => this.filtered().slice(this.page() * PAGE, (this.page() + 1) * PAGE));
  protected readonly range = computed(() => {
    const total = this.filtered().length;
    const from = total ? this.page() * PAGE + 1 : 0;
    return { from, to: Math.min(total, (this.page() + 1) * PAGE), total, last: (this.page() + 1) * PAGE >= total };
  });

  protected setQuery(v: string) {
    this.query.set(v);
    this.page.set(0);
  }

  protected setShow(v: string) {
    this.show.set(v as Show);
    this.page.set(0);
  }

  protected setOwner(v: string) {
    this.owner.set(v);
    this.page.set(0);
  }

  protected clearAll() {
    this.owner.set('all');
    this.query.set('');
    this.show.set('all');
    this.page.set(0);
  }

  protected sortBy(key: SortKey) {
    this.sort.set(key);
  }

  protected ariaSort(key: SortKey) {
    return this.sort() === key ? (key === 'name' ? 'ascending' : 'descending') : 'none';
  }

  protected onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) {
      e.preventDefault();
      this.searchBox()?.nativeElement.focus();
    }
  }
}
