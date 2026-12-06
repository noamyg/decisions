import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { STATUSES } from '../core/models';
import { statusMeta } from '../core/status';

/** A segmented bar of status counts. Static: data, not decoration. */
@Component({
  selector: 'app-status-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bar" role="img" [attr.aria-label]="label()">
      @for (s of segments(); track s.status) {
        <span class="seg" [style.flex-grow]="s.count" [style.background]="s.color"></span>
      }
    </div>`,
  styles: `
    .bar { display: flex; gap: 2px; height: 4px; border-radius: 2px; overflow: hidden; background: var(--l2); }
    .seg { min-width: 2px; }
  `,
})
export class StatusBar {
  readonly counts = input.required<Record<string, number>>();
  protected readonly segments = computed(() => {
    const c = this.counts();
    const order = [...STATUSES, ...Object.keys(c).filter((k) => !(STATUSES as readonly string[]).includes(k))];
    return order.filter((s) => c[s]).map((s) => ({ status: s, count: c[s], color: statusMeta(s).color }));
  });
  protected readonly label = computed(() => this.segments().map((s) => `${s.count} ${s.status}`).join(', '));
}

export function countByStatus(items: { status: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of items) out[i.status] = (out[i.status] ?? 0) + 1;
  return out;
}
