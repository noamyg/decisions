import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RepoCard, RepoSummary } from '../../core/models';
import { Loaded, RepoStore } from '../../core/repo-store';
import { Icon } from '../../shared/icon';
import { relativeTime } from '../../shared/time';
import { Widgets } from '../../shared/widgets';

/** What a repository is, as the landing page shows it (D-048). */
export type CardState = 'loading' | 'error' | 'no-access' | 'lens' | 'invalid' | 'ready' | 'no-agents' | 'empty';

export function cardState(repo: Pick<RepoSummary, 'appAccess'>, card: Loaded<RepoCard>): CardState {
  if (!repo.appAccess) return 'no-access';
  if (card.loading) return 'loading';
  const c = card.data;
  if (card.error || !c) return 'error';
  if (!c.access || !c.repo) return 'no-access';
  const f = c.repo;
  if (f.onboarded) return f.valid ? 'lens' : 'invalid';
  if (f.empty) return 'empty';
  return f.agentDocs.length ? 'ready' : 'no-agents';
}

/**
 * One repository on the landing page (D-037, D-048). The card's surface says what the repository is:
 * - a lilac band (the site header's lilac and ink rule) over a white body: in Lens, with its declared widgets;
 * - a plain white card: agent docs but no LENS.md, ready to onboard;
 * - a quiet card: empty, no agent docs, or out of reach.
 * Only the band carries colour: a big lilac fill next to the cool-grey page read as grey, purple and white
 * (simultaneous contrast; a large bright area also reads louder, the Hunt effect).
 * The card reads only what the API evaluated; it never parses a document itself.
 */
@Component({
  selector: 'app-repo-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, Widgets],
  template: `
    @let r = repo();
    @let s = state();
    <article class="card banded rc" [class.quiet]="s === 'no-agents' || s === 'empty' || s === 'no-access' || s === 'error'" [attr.aria-labelledby]="'rc-' + r.fullName">
      <div class="card-band" [class.lilac]="s === 'lens' || s === 'invalid'">
        @switch (s) {
          @case ('lens') { <span class="sticker"><span class="status-dot mint"></span>In Lens</span> }
          @case ('invalid') { <span class="sticker sun">LENS.md needs a fix</span> }
          @case ('ready') { <span class="sticker sun">Ready to onboard</span> }
          @case ('no-agents') { <span class="sticker"><span class="status-dot" style="--dot: var(--stone-soft)"></span>No agent docs</span> }
          @case ('empty') { <span class="sticker"><span class="status-dot" style="--dot: var(--stone-soft)"></span>Empty</span> }
          @case ('no-access') { <span class="sticker"><span class="status-dot rose"></span>App not installed</span> }
          @case ('error') { <span class="sticker"><span class="status-dot rose"></span>Couldn’t read</span> }
          @default { <div class="skeleton" style="height: 28px; width: 112px; border-radius: var(--radius-pill)"></div> }
        }
        <span class="vis small"><app-icon [name]="r.private ? 'lock' : 'globe'" [size]="12" />{{ r.private ? 'Private' : 'Public' }}</span>
      </div>
      <div class="card-body">
      <h2 class="nm" [id]="'rc-' + r.fullName">
        <a class="stretch" [routerLink]="['/r', r.owner, r.name]">@if (showOwner()) {<span class="owner">{{ r.owner }} / </span>}{{ r.name }}</a>
      </h2>
      <p class="desc">{{ card().data?.project?.summary || r.description || 'No description' }}</p>

      @switch (s) {
        @case ('loading') {
          <div class="skeleton" style="height: 12px; width: 60%"></div>
          <div class="skeleton" style="height: 12px; width: 100%; margin-top: 8px"></div>
        }
        @case ('lens') {
          <p class="facts small"><span class="num">{{ facts()?.markdownCount }}</span> Markdown {{ facts()?.markdownCount === 1 ? 'file' : 'files' }} · pushed {{ pushed() }}</p>
          @if (card().data?.widgets?.length) {
            <app-widgets class="widgets" [widgets]="card().data!.widgets" [link]="['/r', r.owner, r.name]" />
          }
        }
        @case ('invalid') {
          <p class="facts small"><span class="num">{{ facts()?.markdownCount }}</span> Markdown {{ facts()?.markdownCount === 1 ? 'file' : 'files' }} · pushed {{ pushed() }}</p>
          <p class="note small">LENS.md has {{ facts()?.problems?.length }} {{ facts()?.problems?.length === 1 ? 'problem' : 'problems' }}, so Lens shows the files without it. Open the repository to see them.</p>
        }
        @case ('ready') {
          <p class="facts small"><span class="num">{{ facts()?.markdownCount }}</span> Markdown {{ facts()?.markdownCount === 1 ? 'file' : 'files' }} · pushed {{ pushed() }}</p>
          <div class="state">
            <p class="small">Agents work here: <span class="mono agents">{{ agents() }}</span>. Onboard it to show its docs the way they are kept.</p>
            <a class="btn btn-cta btn-sm lift" [routerLink]="['/r', r.owner, r.name]" [queryParams]="{ onboard: 1 }">Onboard</a>
          </div>
        }
        @case ('no-agents') {
          <p class="note small">No agent docs here (AGENTS.md, CLAUDE.md, Cursor rules or any other agent’s), so it doesn’t look AI-managed. Its Markdown is still open to read.</p>
        }
        @case ('empty') {
          <p class="note small">Nothing has been pushed yet.</p>
        }
        @case ('no-access') {
          <div class="state">
            <p class="small">The Lens GitHub App isn’t installed here, so Lens can’t read it.</p>
            @if (installUrl()) { <a class="btn btn-light btn-sm lift" [href]="installUrl()" target="_blank" rel="noopener">Grant app access</a> }
          </div>
        }
        @case ('error') {
          <p class="note small">GitHub didn’t return its files. Open it to see why and to retry.</p>
        }
      }
      </div>
    </article>`,
  styles: `
    :host { display: flex; min-width: 0; }
    .rc { position: relative; flex: 1; min-width: 0; transition: transform var(--t-1) var(--ease-out); }
    @media (hover: hover) { .rc:not(.quiet):has(.stretch:hover) { transform: translate(-2px, -2px); } }
    @media (prefers-reduced-motion: reduce) { .rc { transition: none; } .rc:has(.stretch:hover) { transform: none; } }
    .card-band .sticker { align-self: center; }
    /* The lilac band carries the brand colour; ink text on it, as in the site header. */
    .card-band.lilac .vis { color: var(--ink); }
    .nm { font-size: var(--text-lg); margin: 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: none; line-height: 1.2; }
    .owner { font-weight: 400; color: var(--muted); }
    /* The name link covers the card; inner links and controls sit above it. */
    .stretch { color: var(--ink); }
    .stretch::after { content: ''; position: absolute; inset: 0; border-radius: var(--radius-card); }
    .stretch:hover { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; text-decoration-color: var(--tangerine); }
    .stretch:focus-visible { outline: none; }
    .stretch:focus-visible::after { outline: 3px solid var(--blue); outline-offset: -4px; }
    .lift { position: relative; z-index: 1; }
    .vis { display: inline-flex; align-items: center; gap: 4px; flex: none; color: var(--muted); }
    .desc { margin: 0; font-size: var(--text-sm); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.8em; }
    .facts { margin: 0; color: var(--muted); }
    .num { font-variant-numeric: tabular-nums; font-weight: 600; color: var(--ink); }
    .widgets { margin-top: auto; padding-top: 12px; border-top: 1px solid var(--hairline); }
    .state { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: auto; padding-top: 12px; border-top: 1px solid var(--hairline); }
    .state p { margin: 0; flex: 1 1 180px; }
    .agents { color: var(--ink); overflow-wrap: anywhere; }
    .note { margin: auto 0 0; }
    .quiet .note, .quiet .state { margin-top: 0; }
    .quiet .state { padding-top: 0; border-top: 0; }
  `,
})
export class RepoCardComponent {
  private readonly store = inject(RepoStore);
  readonly repo = input.required<RepoSummary>();
  readonly showOwner = input(true);
  readonly installUrl = input<string | null>(null);

  /** Requested only once the card is on screen (the store queues requests). */
  protected readonly card = computed<Loaded<RepoCard>>(() => (this.repo().appAccess ? this.store.card(this.repo().fullName)() : { loading: false }));
  protected readonly state = computed(() => cardState(this.repo(), this.card()));
  protected readonly facts = computed(() => this.card().data?.repo ?? null);
  protected readonly pushed = computed(() => relativeTime(this.facts()?.pushedAt ?? this.repo().pushedAt));
  /** The agent docs found, shortest first: a few names say enough. */
  protected readonly agents = computed(() => {
    const a = this.facts()?.agentDocs ?? [];
    return a.slice(0, 3).join(', ') + (a.length > 3 ? ` and ${a.length - 3} more` : '');
  });
}
