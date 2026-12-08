import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, viewChild } from '@angular/core';
import { Color } from '../core/models';

let nextId = 0;

export interface Segment {
  label: string;
  color: Color;
  count: number;
  hint?: string | null;
}

/**
 * The `distribution` widget: a segmented bar of counts (the design system's .seg-bar). Data, not decoration.
 * The numbers show in a tooltip on hover or keyboard focus. The tooltip is a popover in the browser's top
 * layer, so card overflow can't clip it.
 */
@Component({
  selector: 'app-status-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    tabindex: '0',
    '[attr.aria-describedby]': 'tipId',
    '(mouseenter)': 'show()',
    '(mouseleave)': 'hide()',
    '(focus)': 'show()',
    '(blur)': 'hide()',
    '(keydown.escape)': 'hide()',
  },
  template: `
    <div class="seg-bar" role="img" [attr.aria-label]="label()">
      @for (s of shown(); track s.label) {
        <span [style.flex-grow]="s.count" [style.--dot]="'var(--' + s.color + ')'"></span>
      }
    </div>
    <div #tip class="tip popover" popover="manual" role="tooltip" [id]="tipId">
      <ul>
        @for (s of shown(); track s.label) {
          <li [attr.title]="s.hint || null"><span class="status-dot" [style.--dot]="'var(--' + s.color + ')'"></span><span class="name">{{ s.label }}</span><span class="n">{{ s.count }}</span></li>
        }
      </ul>
      <div class="total"><span>Total</span><span class="n">{{ total() }}</span></div>
    </div>`,
  styles: `
    :host { display: block; position: relative; padding: 8px 0; cursor: default; border-radius: var(--radius-sm); }
    :host(:focus-visible) { outline: 3px solid var(--blue); outline-offset: 2px; }
    .tip { position: fixed; inset: auto; margin: 0; min-width: 176px; font-size: var(--text-xs); line-height: 1.4; text-align: left; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
    li, .total { display: flex; align-items: center; gap: 8px; }
    .name { flex: 1; color: var(--muted); }
    .n { font-variant-numeric: tabular-nums; font-weight: 600; margin-left: auto; }
    .total { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--hairline); color: var(--muted); }
  `,
})
export class StatusBar {
  readonly segments = input.required<Segment[]>();

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly tipId = `status-bar-tip-${nextId++}`;
  private readonly tip = viewChild<ElementRef<HTMLElement>>('tip');

  protected readonly shown = computed(() => this.segments().filter((s) => s.count > 0));
  protected readonly total = computed(() => this.shown().reduce((n, s) => n + s.count, 0));
  protected readonly label = computed(() => this.shown().map((s) => `${s.count} ${s.label}`).join(', '));

  protected show() {
    const tip = this.tip()?.nativeElement;
    if (!tip || tip.matches(':popover-open')) return;
    tip.showPopover();
    // Under the bar, left-aligned with it; flip above when there is no room below.
    const bar = this.el.nativeElement.getBoundingClientRect();
    const box = tip.getBoundingClientRect();
    const below = bar.bottom + 6;
    const top = below + box.height > window.innerHeight - 8 ? bar.top - box.height - 6 : below;
    const left = Math.min(Math.max(8, bar.left), window.innerWidth - box.width - 8);
    tip.style.top = `${Math.round(top)}px`;
    tip.style.left = `${Math.round(left)}px`;
  }

  protected hide() {
    const tip = this.tip()?.nativeElement;
    if (tip?.matches(':popover-open')) tip.hidePopover();
  }
}
