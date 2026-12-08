import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Widget } from '../core/models';
import { StatusBar } from './status-bar';

/** The widgets a LENS.md declares for the landing card (LENS_FORMAT §3.3), painted from what the API evaluated. */
@Component({
  selector: 'app-widgets',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, StatusBar],
  template: `
    @for (w of widgets(); track $index) {
      @switch (w.type) {
        @case ('distribution') {
          <div class="w">
            <div class="wl small"><span>{{ w.label }}</span><span class="num">{{ w.total }}</span></div>
            @if (w.total) { <app-status-bar class="lift" [segments]="w.segments" /> } @else { <p class="small muted">None yet</p> }
          </div>
        }
        @case ('count') {
          <div class="w row small"><span class="muted">{{ w.label }}</span><span class="num big">{{ w.count }}</span></div>
        }
        @case ('latest') {
          @if (w.text && w.path) {
            <div class="w small"><span class="muted">{{ w.label }}</span>
              <a class="lift latest" [routerLink]="link()" [queryParams]="{ path: w.path }">{{ w.text }}</a>
            </div>
          }
        }
        @case ('documents') {
          @if (w.documents.length) {
            <div class="w small"><span class="muted">{{ w.label }}</span>
              <div class="docs">
                @for (d of w.documents; track d.path) {
                  <a class="doc lift" [routerLink]="link()" [queryParams]="{ path: d.path }">{{ d.label }}</a>
                }
              </div>
            </div>
          }
        }
      }
    }`,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
    .w { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .w.row { flex-direction: row; align-items: baseline; justify-content: space-between; }
    .wl { display: flex; justify-content: space-between; color: var(--muted); }
    .num { font-variant-numeric: tabular-nums; font-weight: 600; color: var(--ink); }
    .big { font-size: var(--text-md); }
    .lift { position: relative; z-index: 1; }
    .latest { color: var(--ink); font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .latest:hover, .doc:hover { text-decoration: underline; text-underline-offset: 3px; }
    .docs { display: flex; flex-wrap: wrap; gap: 4px 12px; }
    .doc { color: var(--ink); font-weight: 500; }
    p { margin: 0; }
  `,
})
export class Widgets {
  readonly widgets = input.required<Widget[]>();
  /** The repository page the links open, e.g. ['/r', owner, name]. */
  readonly link = input.required<unknown[]>();
}
