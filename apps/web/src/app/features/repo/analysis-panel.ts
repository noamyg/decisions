import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Analysis } from '../../core/models';

@Component({
  selector: 'app-analysis-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let a = analysis();
    <section class="panel card card-ai enter-fade" aria-labelledby="an-title">
      @if (a.gist) {
        <div class="gist callout lilac-soft">
          <h3 class="gist-label">What this decision does</h3>
          <p>{{ a.gist }}</p>
          <p class="gist-by small">{{ a.gistBy === 'rules' ? 'Picked from the text by built-in rules' : 'Written by AI' }}</p>
        </div>
      }
      <header>
        <div class="score price" [style.color]="scoreColor()">{{ a.score }}<small>/100</small></div>
        <div>
          <h3 id="an-title">Analysis</h3>
          <p>{{ a.summary }}</p>
          <p class="small">Engine: {{ a.engine === 'heuristic' ? 'built-in rules' : 'AI' }} · {{ a.generatedAt.slice(0, 16).replace('T', ' ') }}</p>
        </div>
      </header>

      <h4>Best-practice checks ({{ passed() }} of {{ a.practices.length }} pass)</h4>
      <ul class="checks rows">
        @for (p of a.practices; track p.practice) {
          <li [class]="p.verdict">
            <span class="v">{{ p.verdict === 'pass' ? 'Pass' : p.verdict === 'warn' ? 'Check' : 'Fail' }}</span>
            <div><b>{{ p.practice }}</b><span>{{ p.note }}</span></div>
          </li>
        }
      </ul>
    </section>`,
  styles: `
    .panel { margin-top: 24px; }
    .gist-label { font-size: var(--text-xs); font-weight: 600; margin-bottom: 4px; }
    .gist p { max-width: 65ch; }
    .gist-by { margin-top: 8px; color: var(--muted); }
    header { display: flex; gap: 16px; align-items: flex-start; }
    .score { flex: none; min-width: 72px; font-variant-numeric: tabular-nums; }
    h3 { font-size: var(--text-md); }
    header p { margin: 4px 0 0; font-size: var(--text-sm); max-width: 65ch; }
    h4 { margin: 16px 0 10px; }
    .checks li { display: flex; gap: 12px; align-items: flex-start; font-size: var(--text-sm); }
    .checks li div { display: flex; flex-direction: column; }
    .checks b { font-weight: 500; color: var(--ink); }
    .checks span { color: var(--muted); }
    .v { flex: none; width: 48px; font-size: var(--text-xs); font-weight: 600; padding-top: 2px; }
    .pass .v { color: var(--ok); } .warn .v { color: var(--warn); } .fail .v { color: var(--danger); }
  `,
})
export class AnalysisPanel {
  readonly analysis = input.required<Analysis>();
  protected readonly passed = computed(() => this.analysis().practices.filter((p) => p.verdict === 'pass').length);
  protected readonly scoreColor = computed(() => (this.analysis().score >= 80 ? 'var(--ok)' : this.analysis().score >= 55 ? 'var(--warn)' : 'var(--danger)'));
}
