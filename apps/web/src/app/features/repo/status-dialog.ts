import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { ApiService, UiError, toUiError } from '../../core/api.service';
import { Decision, STATUSES, StatusPr } from '../../core/models';
import { statusMeta } from '../../core/status';
import { ErrorNote } from '../../shared/error-note';

/**
 * Change status as a slide-over (surfaces: a <10s task keeps the page in view).
 * Native modal <dialog> makes the page inert (focus trap); focus returns to the trigger on close.
 */
@Component({
  selector: 'app-status-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ErrorNote],
  templateUrl: './status-dialog.html',
  styleUrl: './status-dialog.scss',
})
export class StatusDialog {
  private readonly api = inject(ApiService);
  readonly decision = input.required<Decision>();
  readonly repo = input.required<string>();
  readonly indexPath = input<string | null>(null);
  readonly returnFocus = input<HTMLElement | null>(null);
  readonly created = output<{ to: string; pr: StatusPr }>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly choice = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<UiError | null>(null);
  protected readonly pr = signal<StatusPr | null>(null);
  protected readonly closing = signal(false);

  protected readonly options = computed(() => {
    const d = this.decision();
    return STATUSES.map((s) => {
      const locked = d.supersededBy.length > 0 && s !== 'Superseded';
      return {
        status: s,
        color: statusMeta(s).color,
        hint: locked ? `Locked: superseded by ${d.supersededBy.join(', ')}` : statusMeta(s).hint,
        disabled: s === d.status || locked,
        current: s === d.status,
      };
    });
  });

  protected readonly warning = computed(() =>
    this.choice() === 'Superseded' && !this.decision().supersededBy.length
      ? 'No replacing decision is linked yet. Add superseded_by in a later change so readers can follow the chain.'
      : null,
  );

  open() {
    this.choice.set(null);
    this.error.set(null);
    this.pr.set(null);
    this.closing.set(false);
    const el = this.dialog().nativeElement;
    el.showModal();
    queueMicrotask(() => el.querySelector<HTMLElement>('input:not(:disabled)')?.focus());
  }

  /** Exit animation (ease-in, 150ms); Escape is never blocked by it. */
  close() {
    if (this.busy()) return;
    const el = this.dialog().nativeElement;
    this.closing.set(true);
    const done = () => {
      el.close();
      this.closing.set(false);
      this.returnFocus()?.focus();
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else setTimeout(done, 150);
  }

  protected onCancel(e: Event) {
    e.preventDefault();
    this.close();
  }

  protected onBackdrop(e: MouseEvent) {
    if (e.target === this.dialog().nativeElement) this.close();
  }

  protected async submit() {
    const to = this.choice();
    if (!to) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const pr = await this.api.changeStatus(this.repo(), this.decision().id, to);
      this.pr.set(pr);
      this.created.emit({ to, pr });
    } catch (e) {
      this.error.set(toUiError(e, 'the pull request'));
    } finally {
      this.busy.set(false);
    }
  }
}
