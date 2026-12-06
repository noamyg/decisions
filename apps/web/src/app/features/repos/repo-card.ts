import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { RepoSummary } from '../../core/models';
import { RepoStore } from '../../core/repo-store';
import { Icon } from '../../shared/icon';
import { StatusBar, countByStatus } from '../../shared/status-bar';
import { relativeTime } from '../../shared/time';

@Component({
  selector: 'app-repo-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgTemplateOutlet, Icon, StatusBar],
  templateUrl: './repo-card.html',
  styleUrl: './repo-card.scss',
})
export class RepoCard {
  private readonly store = inject(RepoStore);
  readonly repo = input.required<RepoSummary>();
  readonly installUrl = input<string | null>(null);

  protected readonly scan = computed(() => (this.repo().appAccess ? this.store.scan(this.repo().name)() : null));
  protected readonly result = computed(() => this.scan()?.result);
  protected readonly decisions = computed(() => {
    const r = this.result();
    return r?.state === 'ok' ? r.decisions : [];
  });
  protected readonly counts = computed(() => countByStatus(this.decisions()));
  protected readonly active = computed(() => this.decisions().filter((d) => ['Decided', 'Proposed', 'Open'].includes(d.status)).length);
  protected readonly latest = computed(() => this.decisions().reduce((m, d) => (d.date && d.date > m ? d.date : m), ''));
  protected readonly pushed = computed(() => relativeTime(this.repo().pushedAt));
  protected readonly hasLog = computed(() => this.result()?.state === 'ok');
}
