import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Analysis } from '../../core/models';
import { Icon } from '../../shared/icon';
import { StatusPill } from '../../shared/status-pill';

const KIND_LABEL: Record<string, string> = {
  contradiction: 'Possible contradiction',
  overlap: 'Overlapping scope',
  link: 'Broken supersede link',
  'stale-reference': 'Stale reference',
};
const SEVERITY: Record<string, string> = { high: 'High', medium: 'Medium', low: 'Low' };

@Component({
  selector: 'app-analysis-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, StatusPill],
  template: `
    @let a = analysis();
    <section class="panel card enter-fade" aria-labelledby="an-title">
      @if (a.gist) {
        <div class="gist callout lilac-soft">
          <h3 class="gist-label">What this decision does</h3>
          <p>{{ a.gist }}</p>
          <p class="gist-by small">{{ a.gistBy === 'rules' ? 'Picked from the text by built-in rules' : 'Written by ' + a.gistBy }}</p>
        </div>
      }
      <header>
        <div class="score price" [style.color]="scoreColor()">{{ a.score }}<small>/100</small></div>
        <div>
          <h3 id="an-title">Analysis</h3>
          <p>{{ a.summary }}</p>
          <p class="small">Engine: {{ a.engine === 'heuristic' ? 'built-in rules' : a.engine }} · {{ a.generatedAt.slice(0, 16).replace('T', ' ') }}</p>
        </div>
      </header>

      <div class="cols grid2">
        <div>
          <h4>Conflicts with other decisions ({{ a.conflicts.length }})</h4>
          @if (a.conflicts.length) {
            <ul class="conflicts rows">
              @for (c of a.conflicts; track c.id + c.kind) {
                <li [class]="'sev-' + c.severity">
                  <div class="ch"><span class="kind">{{ kind(c.kind) }} · {{ sev(c.severity) }}</span><app-status-pill [status]="c.status" /></div>
                  <a [routerLink]="['/r/' + repo(), c.id]"><span class="mono">{{ c.id }}</span> {{ c.title }}</a>
                  <p>{{ c.reason }}</p>
                </li>
              }
            </ul>
          } @else {
            <p class="clear callout"><app-icon name="check" [size]="16" /> No conflicts with active decisions.</p>
          }
        </div>
        <div>
          <h4>Best-practice checks ({{ passed() }} of {{ a.practices.length }} pass)</h4>
          <ul class="checks rows">
            @for (p of a.practices; track p.practice) {
              <li [class]="p.verdict">
                <span class="v">{{ p.verdict === 'pass' ? 'Pass' : p.verdict === 'warn' ? 'Check' : 'Fail' }}</span>
                <div><b>{{ p.practice }}</b><span>{{ p.note }}</span></div>
              </li>
            }
          </ul>
        </div>
      </div>
    </section>`,
  styles: `
    .panel { margin-top: 16px; }
    .gist-label { font-size: var(--text-xs); font-weight: 600; margin-bottom: 4px; }
    .gist p { max-width: 65ch; }
    .gist-by { margin-top: 8px; color: var(--muted); }
    header { display: flex; gap: 16px; align-items: flex-start; }
    .score { flex: none; min-width: 72px; font-variant-numeric: tabular-nums; }
    h3 { font-size: var(--text-md); }
    header p { margin: 4px 0 0; font-size: var(--text-sm); max-width: 65ch; }
    .cols { margin-top: 12px; }
    h4 { margin-bottom: 10px; }
    .conflicts li { border-left: 6px solid var(--sev); }
    .sev-high { --sev: var(--danger); } .sev-medium { --sev: var(--warn); } .sev-low { --sev: var(--ink); }
    .ch { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .kind { font-size: var(--text-xs); font-weight: 500; color: var(--muted); }
    .sev-high .kind { color: var(--danger); } .sev-medium .kind { color: var(--warn); }
    .conflicts a { display: block; margin-top: 4px; font-size: var(--text-sm); font-weight: 600; color: var(--ink); text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; }
    .conflicts a .mono { color: var(--muted); }
    .conflicts p { margin: 4px 0 0; font-size: var(--text-sm); }
    .clear { display: flex; gap: 8px; align-items: center; font-weight: 600; color: var(--ok); }
    .checks li { display: flex; gap: 12px; align-items: flex-start; font-size: var(--text-sm); }
    .checks li div { display: flex; flex-direction: column; }
    .checks b { font-weight: 500; color: var(--ink); }
    .checks span { color: var(--muted); }
    .v { flex: none; width: 48px; font-size: var(--text-xs); font-weight: 600; padding-top: 2px; }
    .pass .v { color: var(--ok); } .warn .v { color: var(--warn); } .fail .v { color: var(--danger); }
    @media (max-width: 1100px) { .cols { grid-template-columns: minmax(0, 1fr); } }
  `,
})
export class AnalysisPanel {
  readonly analysis = input.required<Analysis>();
  readonly repo = input.required<string>();
  protected readonly passed = computed(() => this.analysis().practices.filter((p) => p.verdict === 'pass').length);
  protected readonly scoreColor = computed(() => (this.analysis().score >= 80 ? 'var(--ok)' : this.analysis().score >= 55 ? 'var(--warn)' : 'var(--danger)'));
  protected kind(k: string) {
    return KIND_LABEL[k] ?? k;
  }
  protected sev(s: string) {
    return SEVERITY[s] ?? s;
  }
}
