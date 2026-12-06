import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, viewChild } from '@angular/core';
import { STATUSES } from '../core/models';
import { statusMeta } from '../core/status';

let nextId = 0;

/**
 * A segmented bar of status counts. Static: data, not decoration.
 * With [details]="true" the numbers stay out of the layout and show in a tooltip on hover or keyboard
 * focus. The tooltip is a popover in the browser's top layer, so table overflow and row-link overlays
 * can't clip or cover it.
 */
@Component({
  selector: 'app-status-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.has-details]': 'details()',
    '[attr.tabindex]': 'details() ? 0 : null',
    '[attr.aria-describedby]': 'details() ? tipId : null',
    '(mouseenter)': 'show()',
    '(mouseleave)': 'hide()',
    '(focus)': 'show()',
    '(blur)': 'hide()',
    '(keydown.escape)': 'hide()',
  },
  template: `
    <div class="bar" role="img" [attr.aria-label]="label()">
      @for (s of segments(); track s.status) {
        <span class="seg" [style.flex-grow]="s.count" [style.background]="s.color"></span>
      }
    </div>
    @if (details()) {
      <div #tip class="tip" popover="manual" role="tooltip" [id]="tipId">
        <ul>
          @for (s of segments(); track s.status) {
            <li><span class="dot" [style.background]="s.color"></span><span class="name">{{ s.status }}</span><span class="n">{{ s.count }}</span></li>
          }
        </ul>
        <div class="total"><span>Total</span><span class="n">{{ total() }}</span></div>
      </div>
    }`,
  styles: `
    :host { display: block; }
    /* A taller hit area than the 4px bar, and above the row's full-width link overlay. */
    :host(.has-details) { position: relative; z-index: 1; padding: 8px 0; cursor: default; border-radius: var(--radius-sm); }
    :host(.has-details:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
    .bar { display: flex; height: 12px; border: 2px solid var(--ink); border-radius: 999px; overflow: hidden; background: var(--white); }
    .seg { min-width: 4px; }
    .seg + .seg { border-left: 2px solid var(--ink); }
    .tip {
      position: fixed; inset: auto; margin: 0; min-width: 176px; padding: 8px 10px;
      border: 2px solid var(--ink); border-radius: var(--radius-sm);
      background: var(--white); color: var(--text); font-size: var(--fs-meta); line-height: 1.4;
      box-shadow: var(--pop-sm); text-align: left;
    }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
    li, .total { display: flex; align-items: center; gap: 8px; }
    .dot { width: 11px; height: 11px; border-radius: 50%; border: 2px solid var(--ink); flex: none; }
    .name { flex: 1; color: var(--text-2); }
    .n { font-variant-numeric: tabular-nums; font-weight: 600; margin-left: auto; }
    .total { margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--border); color: var(--text-2); }
  `,
})
export class StatusBar {
  readonly counts = input.required<Record<string, number>>();
  /** Show the per-status numbers in a hover/focus tooltip. */
  readonly details = input(false);

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly tipId = `status-bar-tip-${nextId++}`;
  private readonly tip = viewChild<ElementRef<HTMLElement>>('tip');

  protected readonly segments = computed(() => {
    const c = this.counts();
    const order = [...STATUSES, ...Object.keys(c).filter((k) => !(STATUSES as readonly string[]).includes(k))];
    return order.filter((s) => c[s]).map((s) => ({ status: s, count: c[s], color: statusMeta(s).color }));
  });
  protected readonly total = computed(() => this.segments().reduce((n, s) => n + s.count, 0));
  protected readonly label = computed(() => this.segments().map((s) => `${s.count} ${s.status}`).join(', '));

  protected show() {
    const tip = this.tip()?.nativeElement;
    if (!tip || tip.matches(':popover-open')) return;
    tip.showPopover();
    // Place it under the bar, right-aligned with it, and flip above when there is no room below.
    const bar = this.el.nativeElement.getBoundingClientRect();
    const box = tip.getBoundingClientRect();
    const below = bar.bottom + 6;
    const top = below + box.height > window.innerHeight - 8 ? bar.top - box.height - 6 : below;
    const left = Math.min(Math.max(8, bar.right - box.width), window.innerWidth - box.width - 8);
    tip.style.top = `${Math.round(top)}px`;
    tip.style.left = `${Math.round(left)}px`;
  }

  protected hide() {
    const tip = this.tip()?.nativeElement;
    if (tip?.matches(':popover-open')) tip.hidePopover();
  }
}

export function countByStatus(items: { status: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of items) out[i.status] = (out[i.status] ?? 0) + 1;
  return out;
}
