import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RepoCard, RepoSummary } from '../../core/models';
import { Loaded, RepoStore } from '../../core/repo-store';
import { Icon } from '../../shared/icon';
import { Widgets } from '../../shared/widgets';
import { relativeTime } from '../../shared/time';

/**
 * One repository on the landing page (D-037): the always-available facts, then the widgets its LENS.md declares.
 * The card reads only what the API evaluated; it never parses a document itself.
 */
@Component({
  selector: 'app-repo-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, Widgets],
  template: `
    @let r = repo();
    <article class="card rc" [attr.aria-labelledby]="'rc-' + r.fullName">
      <header class="top">
        <h2 class="nm" [id]="'rc-' + r.fullName">
          <a class="stretch" [routerLink]="['/r', r.owner, r.name]">@if (showOwner()) {<span class="owner">{{ r.owner }} / </span>}{{ r.name }}</a>
        </h2>
        <span class="vis small"><app-icon [name]="r.private ? 'lock' : 'globe'" [size]="12" />{{ r.private ? 'Private' : 'Public' }}</span>
      </header>
      <p class="desc">{{ project()?.summary || r.description || 'No description' }}</p>

      @if (!r.appAccess) {
        <div class="state">
          <p class="warn small">The Lens GitHub App isn’t installed here, so Lens can’t read it.</p>
          @if (installUrl()) { <a class="btn btn-light btn-sm lift" [href]="installUrl()" target="_blank" rel="noopener">Grant app access</a> }
        </div>
      } @else if (card().loading) {
        <div class="skeleton" style="height: 12px; width: 60%"></div>
        <div class="skeleton" style="height: 12px; width: 100%; margin-top: 8px"></div>
      } @else if (card().error) {
        <p class="warn small">Couldn’t read this repository. Open it to retry.</p>
      } @else if (card().data; as c) {
        @if (c.repo; as f) {
          <p class="facts small"><span class="num">{{ f.markdownCount }}</span> Markdown {{ f.markdownCount === 1 ? 'file' : 'files' }} · pushed {{ pushed() }}</p>
          @if (!f.onboarded) {
            <div class="state">
              <p class="small">No LENS.md yet: every file shows as read-only Markdown.</p>
              <a class="btn btn-light btn-sm lift" [routerLink]="['/r', r.owner, r.name]" [queryParams]="{ onboard: 1 }">Onboard</a>
            </div>
          } @else if (!f.valid) {
            <p class="warn small">LENS.md has {{ f.problems.length }} {{ f.problems.length === 1 ? 'problem' : 'problems' }}. Open it to see them.</p>
          } @else {
            <app-widgets class="widgets" [widgets]="c.widgets" [link]="['/r', r.owner, r.name]" />
          }
        }
      }
    </article>`,
  styles: `
    :host { display: flex; min-width: 0; }
    .rc { position: relative; flex: 1; min-width: 0; padding: 20px; gap: 12px; transition: transform var(--t-1) var(--ease-out); }
    @media (hover: hover) { .rc:has(.stretch:hover) { transform: translate(-2px, -2px); } }
    @media (prefers-reduced-motion: reduce) { .rc { transition: none; } .rc:has(.stretch:hover) { transform: none; } }
    .top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
    .nm { font-size: var(--text-md); margin: 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: none; }
    .owner { color: var(--muted); font-weight: 400; }
    /* The name link covers the card; inner links and controls sit above it. */
    .stretch { color: var(--ink); }
    .stretch::after { content: ''; position: absolute; inset: 0; border-radius: var(--radius-card); }
    .stretch:hover { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; text-decoration-color: var(--tangerine); }
    .stretch:focus-visible { outline: none; }
    .stretch:focus-visible::after { outline: 3px solid var(--blue); outline-offset: 2px; }
    .lift { position: relative; z-index: 1; }
    .vis { display: inline-flex; align-items: center; gap: 4px; flex: none; color: var(--muted); }
    .desc { margin: 0; font-size: var(--text-sm); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.8em; }
    .facts { margin: 0; color: var(--muted); }
    .num { font-variant-numeric: tabular-nums; font-weight: 600; color: var(--ink); }
    .state { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: auto; padding-top: 8px; border-top: 1px solid var(--hairline); }
    .state p { margin: 0; }
    .warn { color: var(--warn); font-weight: 600; margin: 0; }
    .widgets { margin-top: auto; padding-top: 12px; border-top: 1px solid var(--hairline); }
  `,
})
export class RepoCardComponent {
  private readonly store = inject(RepoStore);
  readonly repo = input.required<RepoSummary>();
  readonly showOwner = input(true);
  readonly installUrl = input<string | null>(null);

  /** Requested only once the card is on screen (the store queues requests). */
  protected readonly card = computed<Loaded<RepoCard>>(() => (this.repo().appAccess ? this.store.card(this.repo().fullName)() : { loading: false }));
  protected readonly project = computed(() => this.card().data?.project ?? null);
  protected readonly pushed = computed(() => relativeTime(this.card().data?.repo?.pushedAt ?? this.repo().pushedAt));
}
