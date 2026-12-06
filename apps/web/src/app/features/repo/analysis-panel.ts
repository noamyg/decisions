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

@Component({
  selector: 'app-analysis-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, StatusPill],
  template: `
    @let a = analysis();
    <section class="panel">
      <div class="top">
        <div class="ring" [style.--p]="a.score" [style.--c]="scoreColor()">
          <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" class="bg" /><circle cx="32" cy="32" r="27" class="fg" pathLength="100" [attr.stroke-dasharray]="a.score + ' 100'" /></svg>
          <b>{{ a.score }}</b>
        </div>
        <div class="sum">
          <div class="label"><app-icon name="sparkles" [size]="14" /> Analysis <span class="engine">{{ a.engine === 'heuristic' ? 'built-in rules' : a.engine }}</span></div>
          <p>{{ a.summary }}</p>
        </div>
      </div>

      <div class="cols">
        <div>
          <h4>Conflicts with other decisions <span class="n">{{ a.conflicts.length }}</span></h4>
          @for (c of a.conflicts; track c.id + c.kind; let i = $index) {
            <a class="conf" [routerLink]="['/r', repo(), c.id]" [class]="'sev-' + c.severity" [style.animation-delay.ms]="i * 60">
              <div class="ch"><span class="kind">{{ kind(c.kind) }}</span><span class="mono">{{ c.id }}</span><app-status-pill [status]="c.status" /></div>
              <div class="ct">{{ c.title }}</div>
              <div class="cr">{{ c.reason }}</div>
            </a>
          } @empty {
            <div class="clear"><app-icon name="check" [size]="16" /> No conflicts found with active decisions.</div>
          }
        </div>
        <div>
          <h4>Best-practice checks <span class="n">{{ passed() }}/{{ a.practices.length }}</span></h4>
          <ul class="checks">
            @for (p of a.practices; track p.practice; let i = $index) {
              <li [class]="p.verdict" [style.animation-delay.ms]="i * 45">
                <span class="v">@switch (p.verdict) { @case ('pass') { <app-icon name="check" [size]="13" /> } @case ('warn') { ! } @default { <app-icon name="x" [size]="13" /> } }</span>
                <div><b>{{ p.practice }}</b><span>{{ p.note }}</span></div>
              </li>
            }
          </ul>
        </div>
      </div>
    </section>`,
  styles: `
    .panel { margin-top: 18px; padding: 20px; border-radius: 16px; border: 1px solid rgba(139,92,246,.3);
      background: radial-gradient(600px 200px at 0% 0%, rgba(139,92,246,.12), transparent 70%), rgba(255,255,255,.02); animation: rise .5s var(--ease) both; }
    .top { display: flex; gap: 18px; align-items: center; }
    .ring { position: relative; width: 64px; height: 64px; flex: none; }
    .ring svg { width: 64px; height: 64px; transform: rotate(-90deg); }
    .ring circle { fill: none; stroke-width: 6; stroke-linecap: round; }
    .ring .bg { stroke: rgba(255,255,255,.07); }
    .ring .fg { stroke: var(--c); filter: drop-shadow(0 0 6px var(--c)); animation: ring 1.2s var(--ease) both; }
    @keyframes ring { from { stroke-dasharray: 0 100; } }
    .ring b { position: absolute; inset: 0; display: grid; place-items: center; font-size: 18px; font-weight: 800; letter-spacing: -.03em; }
    .label { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .1em; color: #c4b5fd; }
    .engine { font-family: var(--mono); text-transform: none; letter-spacing: 0; font-weight: 500; color: var(--text-3); margin-left: 4px; }
    .sum p { margin: 4px 0 0; font-size: 14px; color: var(--text); }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; margin-top: 20px; }
    h4 { margin: 0 0 10px; font-size: 12px; text-transform: uppercase; letter-spacing: .1em; color: var(--text-3); display: flex; gap: 8px; align-items: center; }
    .n { font-family: var(--mono); color: var(--text-2); letter-spacing: 0; }
    .conf { display: block; padding: 11px 12px; border-radius: 12px; margin-bottom: 8px; border: 1px solid var(--border); background: rgba(255,255,255,.025);
      border-left: 3px solid var(--sev); transition: transform .25s var(--ease), background .2s; animation: rise .45s var(--ease) both; }
    .conf:hover { transform: translateX(3px); background: rgba(255,255,255,.05); }
    .sev-high { --sev: var(--danger); } .sev-medium { --sev: var(--warn); } .sev-low { --sev: var(--text-3); }
    .ch { display: flex; align-items: center; gap: 8px; }
    .kind { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--sev); flex: 1; }
    .ct { margin-top: 5px; font-size: 13px; font-weight: 600; }
    .cr { margin-top: 3px; font-size: 12.5px; color: var(--text-2); line-height: 1.45; }
    .clear { display: flex; gap: 8px; align-items: center; color: var(--ok); font-size: 13.5px; padding: 10px 0; }
    .checks { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .checks li { display: flex; gap: 10px; align-items: flex-start; font-size: 12.5px; animation: rise .4s var(--ease) both; }
    .checks li div { display: flex; flex-direction: column; }
    .checks b { font-size: 13px; font-weight: 600; }
    .checks span { color: var(--text-2); }
    .v { flex: none; width: 20px; height: 20px; border-radius: 7px; display: grid; place-items: center; font-weight: 800; font-size: 12px; margin-top: 1px; }
    .pass .v { color: var(--ok); background: rgba(52,211,153,.12); }
    .warn .v { color: var(--warn); background: rgba(251,191,36,.12); }
    .fail .v { color: var(--danger); background: rgba(251,113,133,.12); }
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
}
