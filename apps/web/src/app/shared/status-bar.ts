import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { STATUSES } from '../core/models';
import { statusMeta } from '../core/status';

/** A segmented bar of status counts, animating in from the left. */
@Component({
  selector: 'app-status-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bar" role="img" [attr.aria-label]="label()">
      @for (s of segments(); track s.status; let i = $index) {
        <span class="seg" [style.flex-grow]="s.count" [style.background]="s.color" [style.animation-delay.ms]="i * 70" [attr.title]="s.status + ': ' + s.count"></span>
      }
    </div>`,
  styles: `
    .bar { display: flex; gap: 3px; height: 6px; border-radius: 99px; overflow: hidden; }
    .seg { min-width: 4px; border-radius: 99px; transform-origin: left; animation: grow .9s var(--ease) both; }
    @keyframes grow { from { transform: scaleX(0); opacity: 0; } }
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
