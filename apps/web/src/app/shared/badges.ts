import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Badge } from '../core/models';

/**
 * The badges LENS.md declares, as a dot plus a word (the design system's status pattern: status is metadata,
 * never a control). The colour is a design token name from the API, painted as var(--<token>).
 */
@Component({
  selector: 'app-badges',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (b of badges(); track $index) {<span class="b" [class.lg]="size() === 'lg'"><span class="status-dot" [style.--dot]="'var(--' + b.color + ')'"></span>{{ b.text }}</span>}`,
  styles: `
    :host { display: inline-flex; flex-wrap: wrap; gap: 4px 12px; min-width: 0; }
    .b { display: inline-flex; align-items: center; gap: 8px; font-size: var(--text-xs); font-weight: 500; color: var(--muted); white-space: nowrap; }
    .b.lg { font-size: var(--text-sm); color: var(--ink); gap: 8px; }
  `,
})
export class Badges {
  readonly badges = input.required<Badge[]>();
  readonly size = input<'md' | 'lg'>('md');
}
