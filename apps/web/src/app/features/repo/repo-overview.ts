import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Decision, STATUSES } from '../../core/models';
import { statusMeta } from '../../core/status';
import { StatusPill } from '../../shared/status-pill';

/** Shown when no decision is selected: a donut of statuses, recent decisions, and flags worth a look. */
@Component({
  selector: 'app-repo-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, StatusPill],
  template: `
    <div class="wrap enter-fade">
      <div class="head">
        <svg viewBox="0 0 120 120" class="donut" aria-hidden="true">
          <circle cx="60" cy="60" r="48" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="14" />
          @for (a of arcs(); track a.status; let i = $index) {
            <circle cx="60" cy="60" r="48" fill="none" [attr.stroke]="a.color" stroke-width="14" pathLength="100"
              [attr.stroke-dasharray]="a.len + ' ' + (100 - a.len)" [attr.stroke-dashoffset]="-a.offset"
              class="arc" [style.animation-delay.ms]="i * 90" transform="rotate(-90 60 60)" />
          }
          <text x="60" y="58" text-anchor="middle" class="n">{{ decisions().length }}</text>
          <text x="60" y="76" text-anchor="middle" class="l">decisions</text>
        </svg>
        <div class="legend">
          @for (a of arcs(); track a.status) {
            <div class="li"><span class="dot" [style.background]="a.color"></span>{{ a.status }}<b>{{ a.count }}</b></div>
          }
        </div>
      </div>

      <p class="muted pick">Pick a decision on the left, or press <span class="kbd">j</span> to start.</p>

      @if (flags().length) {
        <h3>Worth a look</h3>
        <div class="cards">
          @for (d of flags(); track d.id) {
            <a class="mini glass" [routerLink]="['/r', repo(), d.id]">
              <div class="t"><span class="mono">{{ d.id }}</span><app-status-pill [status]="d.status" /></div>
              <div class="tt">{{ d.title }}</div>
              <div class="why">{{ d.why }}</div>
            </a>
          }
        </div>
      }

      <h3>Most recent</h3>
      <div class="recent">
        @for (d of recent(); track d.id) {
          <a class="rec" [routerLink]="['/r', repo(), d.id]">
            <span class="mono faint">{{ d.date }}</span><span class="mono">{{ d.id }}</span><span class="rt">{{ d.title }}</span><app-status-pill [status]="d.status" />
          </a>
        }
      </div>
    </div>`,
  styles: `
    .wrap { max-width: 860px; }
    .head { display: flex; align-items: center; gap: 36px; flex-wrap: wrap; }
    .donut { width: 168px; height: 168px; filter: drop-shadow(0 10px 30px rgba(139,92,246,.25)); }
    .arc { animation: draw 1.1s var(--ease) both; }
    @keyframes draw { from { stroke-dasharray: 0 100; } }
    .n { font: 800 28px var(--font); fill: var(--text); letter-spacing: -.03em; }
    .l { font: 500 10px var(--font); fill: var(--text-3); }
    .legend { display: grid; grid-template-columns: repeat(2, minmax(140px, 1fr)); gap: 10px 26px; }
    .li { display: flex; align-items: center; gap: 9px; font-size: 13.5px; color: var(--text-2); }
    .li b { margin-left: auto; color: var(--text); font-variant-numeric: tabular-nums; }
    .dot { width: 9px; height: 9px; border-radius: 3px; }
    .pick { margin: 26px 0 8px; }
    h3 { font-size: 12px; text-transform: uppercase; letter-spacing: .12em; color: var(--text-3); margin: 30px 0 12px; }
    .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; }
    .mini { padding: 14px; transition: transform .3s var(--ease), border-color .3s; }
    .mini:hover { transform: translateY(-3px); border-color: var(--border-strong); }
    .t { display: flex; justify-content: space-between; align-items: center; }
    .tt { margin-top: 8px; font-size: 13.5px; font-weight: 600; line-height: 1.4; }
    .why { margin-top: 6px; font-size: 12px; color: var(--warn); }
    .recent { display: flex; flex-direction: column; }
    .rec { display: grid; grid-template-columns: 92px 60px 1fr auto; gap: 12px; align-items: center; padding: 10px 8px; border-radius: 10px; font-size: 13.5px; transition: background .2s; }
    .rec:hover { background: var(--surface-2); }
    .rt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  `,
})
export class RepoOverview {
  readonly decisions = input.required<Decision[]>();
  readonly counts = input.required<Record<string, number>>();
  readonly repo = input.required<string>();

  protected readonly arcs = computed(() => {
    const c = this.counts();
    const total = this.decisions().length || 1;
    let offset = 0;
    return [...STATUSES, ...Object.keys(c).filter((k) => !(STATUSES as readonly string[]).includes(k))]
      .filter((s) => c[s])
      .map((s) => {
        const len = (c[s] / total) * 100;
        const arc = { status: s, count: c[s], color: statusMeta(s).color, len: Math.max(0, len - 0.8), offset };
        offset += len;
        return arc;
      });
  });

  protected readonly recent = computed(() => [...this.decisions()].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.id.localeCompare(a.id)).slice(0, 8));

  protected readonly flags = computed(() => {
    const out: (Decision & { why: string })[] = [];
    const now = Date.now();
    for (const d of this.decisions()) {
      if (d.supersededBy.length && d.status !== 'Superseded') out.push({ ...d, why: 'Superseded, but its status says otherwise' });
      else if ((d.status === 'Proposed' || d.status === 'Open') && d.date && now - Date.parse(d.date) > 14 * 864e5) out.push({ ...d, why: `${d.status} since ${d.date}` });
      else if (d.briefConflict && ['Decided', 'Proposed', 'Open'].includes(d.status)) out.push({ ...d, why: '⚠ Pulls against the brief' });
    }
    return out.slice(0, 6);
  });
}
