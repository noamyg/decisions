import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { UiError } from '../core/api.service';
import { Icon } from './icon';

/** An error in plain words with a recovery action, plus "Copy error details" for support (errors skill). */
@Component({
  selector: 'app-error-note',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="err" role="alert">
      <app-icon name="alert" [size]="16" />
      <p>{{ error().message }}</p>
      <div class="actions">
        @if (retryLabel()) { <button class="btn" (click)="retry.emit()">{{ retryLabel() }}</button> }
        <button class="btn btn-ghost" (click)="copy()">{{ copied() ? 'Copied' : 'Copy error details' }}</button>
      </div>
    </div>`,
  styles: `
    .err { display: grid; grid-template-columns: 16px 1fr; gap: 8px 12px; align-items: start; padding: 16px; border-radius: var(--radius);
      border: 1px solid color-mix(in srgb, var(--danger) 35%, transparent); background: color-mix(in srgb, var(--danger) 6%, var(--l1)); }
    app-icon { color: var(--danger); margin-top: 2px; }
    p { margin: 0; font-size: var(--fs-2); color: var(--text); }
    .actions { grid-column: 2; display: flex; gap: 8px; flex-wrap: wrap; }
  `,
})
export class ErrorNote {
  readonly error = input.required<UiError>();
  readonly retryLabel = input<string | null>(null);
  readonly retry = output<void>();
  protected readonly copied = signal(false);

  protected async copy() {
    await navigator.clipboard?.writeText(this.error().details);
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 2000);
  }
}
