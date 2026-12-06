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
    <section class="panel surface enter-fade" aria-labelledby="an-title">
      @if (a.gist) {
        <div class="gist">
          <h3 class="gist-label">What this decision does</h3>
          <p>{{ a.gist }}</p>
          <p class="gist-by">{{ a.gistBy === 'rules' ? 'Picked from the text by built-in rules' : 'Written by ' + a.gistBy }}</p>
        </div>
      }
      <header>
        <div class="score" [style.color]="scoreColor()"><b>{{ a.score }}</b><span>/100</span></div>
        <div>
          <h3 id="an-title">Analysis</h3>
          <p>{{ a.summary }}</p>
          <p class="meta">Engine: {{ a.engine === 'heuristic' ? 'built-in rules' : a.engine }} · {{ a.generatedAt.slice(0, 16).replace('T', ' ') }}</p>
        </div>
      </header>

      <div class="cols">
        <div>
          <h4>Conflicts with other decisions ({{ a.conflicts.length }})</h4>
          @if (a.conflicts.length) {
            <ul class="conflicts">
              @for (c of a.conflicts; track c.id + c.kind) {
                <li [class]="'sev-' + c.severity">
                  <div class="ch"><span class="kind">{{ kind(c.kind) }} · {{ sev(c.severity) }}</span><app-status-pill [status]="c.status" /></div>
                  <a [routerLink]="['/r/' + repo(), c.id]"><span class="mono">{{ c.id }}</span> {{ c.title }}</a>
                  <p>{{ c.reason }}</p>
                </li>
              }
            </ul>
          } @else {
            <p class="clear"><app-icon name="check" [size]="16" /> No conflicts with active decisions.</p>
          }
        </div>
        <div>
          <h4>Best-practice checks ({{ passed() }} of {{ a.practices.length }} pass)</h4>
          <ul class="checks">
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
    .panel { margin-top: 16px; padding: 24px; }
    .gist { margin-bottom: 24px; padding: 16px 20px; border: var(--line); border-radius: var(--radius-sm); background: var(--lilac-soft); }
    .gist-label { font-size: var(--fs-meta); font-weight: 600; color: var(--ink); margin-bottom: 4px; }
    .gist .gist-by { margin-top: 8px; font-size: var(--fs-meta); color: var(--text-3); }
    .gist p { margin: 0; font-size: var(--fs-body); line-height: 1.5; color: var(--text); max-width: 65ch; }
    header { display: flex; gap: 16px; align-items: flex-start; }
    .score { flex: none; display: flex; align-items: baseline; gap: 2px; min-width: 72px; }
    .score b { font-family: var(--display); font-size: 2.6rem; font-weight: 800; letter-spacing: -0.03em; line-height: 1.1; font-variant-numeric: tabular-nums; }
    .score span { font-size: var(--fs-meta); color: var(--text-3); }
    h3 { font-size: var(--fs-body); }
    header p { margin: 4px 0 0; font-size: var(--fs-2); color: var(--text-2); max-width: 65ch; }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 24px; }
    h4 { font-size: var(--fs-body); font-weight: 800; color: var(--text); margin-bottom: 10px; }
    ul { list-style: none; margin: 0; padding: 0; }
    .conflicts { border: var(--line); border-radius: var(--radius-sm); overflow: hidden; }
    .conflicts li { padding: 12px 16px; border-bottom: 1px solid var(--border); border-left: 6px solid var(--sev); }
    .conflicts li:last-child { border-bottom: 0; }
    .sev-high { --sev: var(--danger); } .sev-medium { --sev: var(--warn); } .sev-low { --sev: var(--border-l3); }
    .ch { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .kind { font-size: var(--fs-meta); font-weight: 500; color: var(--text-2); }
    .sev-high .kind { color: var(--danger); } .sev-medium .kind { color: var(--warn); }
    .conflicts a { display: block; margin-top: 4px; font-size: var(--fs-2); font-weight: 600; color: var(--ink); text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; text-decoration-color: var(--lilac); }
    .conflicts a .mono { color: var(--text-3); }
    .conflicts p { margin: 4px 0 0; font-size: var(--fs-2); color: var(--text-2); }
    .clear { display: flex; gap: 8px; align-items: center; margin: 0; padding: 10px 14px; border: var(--line); border-radius: var(--radius-sm); background: var(--white); font-size: var(--fs-2); font-weight: 600; color: var(--ok); }
    .checks { border: var(--line); border-radius: var(--radius-sm); overflow: hidden; }
    .checks li { display: flex; gap: 12px; align-items: flex-start; padding: 8px 12px; border-bottom: 1px solid var(--border); font-size: var(--fs-2); }
    .checks li:last-child { border-bottom: 0; }
    .checks li div { display: flex; flex-direction: column; }
    .checks b { font-weight: 500; }
    .checks span { color: var(--text-2); }
    .v { flex: none; width: 48px; font-size: var(--fs-meta); font-weight: 600; padding-top: 2px; }
    .pass .v { color: var(--ok); } .warn .v { color: var(--warn); } .fail .v { color: var(--danger); }
    @media (max-width: 1100px) { .cols { grid-template-columns: 1fr; } }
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
