import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Decision, STATUSES } from '../../core/models';
import { statusMeta } from '../../core/status';
import { StatusBar } from '../../shared/status-bar';
import { StatusPill } from '../../shared/status-pill';

/** The detail pane before a selection: what belongs here, why, and one action (empty-states). */
@Component({
  selector: 'app-repo-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, StatusPill, StatusBar],
  template: `
    <div class="wrap">
      <h2>Select a decision to read it</h2>
      <p class="muted">Each decision shows its status, what it replaced, and what replaced it. Analyze it to check it against other decisions.</p>
      @if (newest(); as n) { <a class="btn btn-primary" [routerLink]="['/r/' + repo(), n.id]">Open the newest decision ({{ n.id }})</a> }

      <h3>Status</h3>
      <app-status-bar [counts]="counts()" />
      <ul class="legend">
        @for (s of rows(); track s.status) {
          <li><span class="dot" [style.background]="s.color"></span>{{ s.status }}<span class="n">{{ s.count }}</span></li>
        }
      </ul>

      @if (flags().length) {
        <h3>Worth a look</h3>
        <ul class="list">
          @for (d of flags(); track d.id) {
            <li>
              <a [routerLink]="['/r/' + repo(), d.id]"><span class="mono">{{ d.id }}</span> {{ d.title }}</a>
              <span class="why">{{ d.why }}</span>
            </li>
          }
        </ul>
      }

      <h3>Most recent</h3>
      <ul class="list">
        @for (d of recent(); track d.id) {
          <li class="rec">
            <a [routerLink]="['/r/' + repo(), d.id]"><span class="mono">{{ d.id }}</span> {{ d.title }}</a>
            <span class="side"><span class="mono meta">{{ d.date }}</span><app-status-pill [status]="d.status" /></span>
          </li>
        }
      </ul>
    </div>`,
  styles: `
    .wrap { max-width: 72ch; }
    h2 { font-size: var(--fs-h2); line-height: 1.25; }
    .wrap > p { margin: 8px 0 16px; font-size: var(--fs-body); max-width: 65ch; }
    h3 { font-size: var(--fs-body); font-weight: 800; color: var(--text); margin: 32px 0 8px; }
    app-status-bar { display: block; }
    .legend { list-style: none; margin: 12px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px 24px; }
    .legend li { display: flex; align-items: center; gap: 8px; font-size: var(--fs-2); color: var(--text-2); }
    .legend .n { margin-left: auto; color: var(--text); font-variant-numeric: tabular-nums; }
    .list { list-style: none; margin: 0; padding: 0; border: var(--line); border-radius: var(--radius-sm); overflow: hidden; }
    .list li { display: flex; flex-direction: column; gap: 2px; padding: 12px 16px; border-bottom: 1px solid var(--border); }
    .list li:last-child { border-bottom: 0; }
    .list a { font-size: var(--fs-2); font-weight: 600; color: var(--ink); }
    .list a:hover { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; text-decoration-color: var(--tangerine); }
    .list a .mono { color: var(--text-3); }
    .why { font-size: var(--fs-meta); font-weight: 600; color: var(--warn); }
    .rec { flex-direction: row !important; align-items: center; justify-content: space-between; gap: 16px; }
    .rec a { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .side { display: flex; align-items: center; gap: 12px; flex: none; }
  `,
})
export class RepoOverview {
  readonly decisions = input.required<Decision[]>();
  readonly counts = input.required<Record<string, number>>();
  readonly repo = input.required<string>();

  protected readonly rows = computed(() => {
    const c = this.counts();
    return [...STATUSES, ...Object.keys(c).filter((k) => !(STATUSES as readonly string[]).includes(k))]
      .filter((s) => c[s])
      .map((s) => ({ status: s, count: c[s], color: statusMeta(s).color }));
  });

  private readonly byDate = computed(() => [...this.decisions()].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.id.localeCompare(a.id)));
  protected readonly newest = computed(() => this.byDate()[0] ?? null);
  protected readonly recent = computed(() => this.byDate().slice(0, 6));

  protected readonly flags = computed(() => {
    const out: (Decision & { why: string })[] = [];
    const now = Date.now();
    for (const d of this.decisions()) {
      if (d.supersededBy.length && d.status !== 'Superseded') out.push({ ...d, why: `Has superseded_by but its status is ${d.status}` });
      else if ((d.status === 'Proposed' || d.status === 'Open') && d.date && now - Date.parse(d.date) > 14 * 864e5) out.push({ ...d, why: `${d.status} since ${d.date}` });
      else if (d.briefConflict && ['Decided', 'Proposed', 'Open'].includes(d.status)) out.push({ ...d, why: 'Pulls against the brief (decided on purpose)' });
    }
    return out.slice(0, 6);
  });
}
