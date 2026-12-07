import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Conflicts } from '../../core/models';
import { Icon } from '../../shared/icon';
import { StatusPill } from '../../shared/status-pill';

const KIND_LABEL: Record<string, string> = {
  contradiction: 'Possible contradiction',
  overlap: 'Overlapping scope',
  link: 'Broken supersede link',
  'stale-reference': 'Stale reference',
};
const SEVERITY: Record<string, string> = { high: 'High', medium: 'Medium', low: 'Low' };

/** Conflicts with other decisions, shown after "Find conflicts" (D-029). */
@Component({
  selector: 'app-conflicts-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, StatusPill],
  template: `
    @let c = result();
    <section class="panel card card-ai enter-fade" aria-labelledby="cf-title">
      <h3 id="cf-title">Conflicts with other decisions ({{ c.conflicts.length }})</h3>
      <p class="small">Engine: {{ c.engine === 'heuristic' ? 'built-in rules' : 'AI' }} · {{ c.generatedAt.slice(0, 16).replace('T', ' ') }}</p>
      @if (c.conflicts.length) {
        <ul class="conflicts rows">
          @for (f of c.conflicts; track f.id + f.kind) {
            <li [class]="'sev-' + f.severity">
              <div class="ch"><span class="kind">{{ kind(f.kind) }} · {{ sev(f.severity) }}</span><app-status-pill [status]="f.status" /></div>
              <a [routerLink]="['/r/' + repo(), f.id]"><span class="mono">{{ f.id }}</span> {{ f.title }}</a>
              <p>{{ f.reason }}</p>
            </li>
          }
        </ul>
      } @else {
        <p class="clear callout"><app-icon name="check" [size]="16" /> No conflicts with active decisions.</p>
      }
    </section>`,
  styles: `
    .panel { margin-top: 24px; }
    h3 { font-size: var(--text-md); }
    .small { margin: 4px 0 12px; }
    .conflicts li { border-left: 6px solid var(--sev); }
    .sev-high { --sev: var(--danger); } .sev-medium { --sev: var(--warn); } .sev-low { --sev: var(--ink); }
    .ch { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .kind { font-size: var(--text-xs); font-weight: 500; color: var(--muted); }
    .sev-high .kind { color: var(--danger); } .sev-medium .kind { color: var(--warn); }
    .conflicts a { display: block; margin-top: 4px; font-size: var(--text-sm); font-weight: 600; color: var(--ink); text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; }
    .conflicts a .mono { color: var(--muted); }
    .conflicts p { margin: 4px 0 0; font-size: var(--text-sm); }
    .clear { display: flex; gap: 8px; align-items: center; font-weight: 600; color: var(--ok); }
  `,
})
export class ConflictsPanel {
  readonly result = input.required<Conflicts>();
  readonly repo = input.required<string>();
  protected kind(k: string) {
    return KIND_LABEL[k] ?? k;
  }
  protected sev(s: string) {
    return SEVERITY[s] ?? s;
  }
}
