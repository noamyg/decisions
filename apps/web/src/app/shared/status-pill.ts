import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { statusMeta } from '../core/status';

@Component({
  selector: 'app-status-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="pill" [class.lg]="size() === 'lg'" [style.--c]="meta().color" [attr.title]="meta().hint">
    <span class="dot"></span>{{ meta().label }}@if (note()) {<span class="note">· {{ note() }}</span>}</span>`,
  styles: `
    .pill {
      display: inline-flex; align-items: center; gap: 7px; height: 24px; padding: 0 10px 0 9px;
      border-radius: 99px; font: 600 12px/1 var(--font); letter-spacing: .01em; white-space: nowrap;
      color: color-mix(in srgb, var(--c) 85%, white);
      background: color-mix(in srgb, var(--c) 12%, transparent);
      border: 1px solid color-mix(in srgb, var(--c) 30%, transparent);
    }
    .pill.lg { height: 30px; padding: 0 14px 0 12px; font-size: 13px; }
    .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--c); box-shadow: 0 0 10px var(--c); }
    .note { font-weight: 500; opacity: .75; }
  `,
})
export class StatusPill {
  readonly status = input.required<string>();
  readonly note = input<string | null>(null);
  readonly size = input<'md' | 'lg'>('md');
  protected readonly meta = computed(() => statusMeta(this.status()));
}
