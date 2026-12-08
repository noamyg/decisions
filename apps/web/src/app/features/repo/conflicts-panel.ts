import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Conflicts } from '../../core/models';
import { Badges } from '../../shared/badges';
import { Icon } from '../../shared/icon';

const KIND_LABEL: Record<string, string> = { contradiction: 'Possible contradiction', overlap: 'Overlapping ground' };
const SEVERITY: Record<string, string> = { high: 'High', medium: 'Medium', low: 'Low' };

/** Conflicts with other items of the same collection, shown after "Find conflicts" (D-029). */
@Component({
  selector: 'app-conflicts-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, Badges],
  template: `
    @let c = result();
    <section class="panel card card-ai enter-fade" aria-labelledby="cf-title">
      <h3 id="cf-title">Conflicts within the collection ({{ c.conflicts.length }})</h3>
      <p class="small">Engine: {{ c.engine === 'heuristic' ? 'built-in rules' : 'AI' }} · {{ c.generatedAt.slice(0, 16).replace('T', ' ') }}</p>
      @if (c.conflicts.length) {
        <ul class="conflicts rows">
          @for (f of c.conflicts; track f.path + f.kind) {
            <li [class]="'sev-' + f.severity">
              <div class="ch"><span class="kind">{{ kind(f.kind) }} · {{ sev(f.severity) }}</span><app-badges [badges]="f.badges" /></div>
              <a [routerLink]="[]" [queryParams]="{ path: f.path }">{{ f.title }}</a>
              <p>{{ f.reason }}</p>
            </li>
          }
        </ul>
      } @else {
        <p class="clear callout"><app-icon name="check" [size]="16" /> No conflicts found.</p>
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
    .conflicts p { margin: 4px 0 0; font-size: var(--text-sm); }
    .clear { display: flex; gap: 8px; align-items: center; font-weight: 600; color: var(--ok); }
  `,
})
export class ConflictsPanel {
  readonly result = input.required<Conflicts>();
  protected kind(k: string) {
    return KIND_LABEL[k] ?? k;
  }
  protected sev(s: string) {
    return SEVERITY[s] ?? s;
  }
}
