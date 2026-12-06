import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { ApiService, errorMessage } from '../../core/api.service';
import { Decision, STATUSES, StatusPr } from '../../core/models';
import { statusMeta } from '../../core/status';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-status-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  templateUrl: './status-dialog.html',
  styleUrl: './status-dialog.scss',
})
export class StatusDialog {
  private readonly api = inject(ApiService);
  readonly decision = input.required<Decision>();
  readonly repo = input.required<string>();
  readonly indexPath = input<string | null>(null);
  readonly created = output<{ to: string; pr: StatusPr }>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly choice = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly pr = signal<StatusPr | null>(null);

  protected readonly options = computed(() => {
    const d = this.decision();
    return STATUSES.map((s) => {
      const meta = statusMeta(s);
      const locked = d.supersededBy.length > 0 && s !== 'Superseded';
      return {
        status: s,
        color: meta.color,
        hint: locked ? `Superseded by ${d.supersededBy.join(', ')}, so it must stay Superseded` : meta.hint,
        disabled: s === d.status || locked,
        current: s === d.status,
      };
    });
  });

  protected readonly warning = computed(() =>
    this.choice() === 'Superseded' && !this.decision().supersededBy.length
      ? 'No superseding decision is linked yet. Consider adding superseded_by in the replacing decision too.'
      : null,
  );

  open() {
    this.choice.set(null);
    this.error.set(null);
    this.pr.set(null);
    this.dialog().nativeElement.showModal();
  }

  close() {
    this.dialog().nativeElement.close();
  }

  protected onBackdrop(e: MouseEvent) {
    if (e.target === this.dialog().nativeElement && !this.busy()) this.close();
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
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
