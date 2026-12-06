import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { statusMeta } from '../core/status';

/** Decision status as a semantic dot + text. Not a pill: status is metadata, not a control (anti-slop). */
@Component({
  selector: 'app-status-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="status" [class.lg]="size() === 'lg'"><span class="status-dot" [style.background]="meta().color"></span>{{ meta().label }}@if (note()) {<span class="note">({{ note() }})</span>}</span>`,
  styles: `
    .status { display: inline-flex; align-items: center; gap: 8px; font-size: var(--text-xs); font-weight: 500; color: var(--muted); white-space: nowrap; }
    .status.lg { font-size: var(--text-sm); color: var(--ink); }
    .note { color: var(--muted); font-weight: 400; }
  `,
})
export class StatusPill {
  readonly status = input.required<string>();
  readonly note = input<string | null>(null);
  readonly size = input<'md' | 'lg'>('md');
  protected readonly meta = computed(() => statusMeta(this.status()));
}
